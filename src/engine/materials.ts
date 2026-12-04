import { MATERIAL_LEAD_DAYS, MATERIAL_PRICES_USD, MAX_ORDER_QUANTITY } from '../data/market';
import { leadTimeFactor, materialPriceFactor } from './departments';
import { postTransaction } from './finance';
import { newId } from './ids';
import { addLog } from './log';
import type { GameState, Material } from './types';

/** Harga spot per unit setelah efek procurement, kepala departemen, dan event. */
export function materialUnitPrice(state: GameState, material: Material): number {
  const spot = material === 'steel' ? state.market.steelPrice : MATERIAL_PRICES_USD[material];
  return spot * materialPriceFactor(state);
}

/** Bagian pesanan baja yang tertutup hedging (harga terkunci), urut kedaluwarsa terdekat. */
function hedgedPortions(state: GameState, quantity: number): { tons: number; priceUsd: number }[] {
  const portions: { tons: number; priceUsd: number }[] = [];
  let left = quantity;
  for (const h of [...state.hedges].sort((a, b) => a.expiresDay - b.expiresDay)) {
    if (left <= 0) break;
    const tons = Math.min(left, h.tons);
    if (tons > 0) portions.push({ tons, priceUsd: h.priceUsd });
    left -= tons;
  }
  return portions;
}

export function orderCost(state: GameState, material: Material, quantity: number): number {
  if (material !== 'steel') return Math.round(materialUnitPrice(state, material) * quantity);
  const hedged = hedgedPortions(state, quantity);
  const hedgedTons = hedged.reduce((n, p) => n + p.tons, 0);
  const factor = materialPriceFactor(state);
  const hedgedCost = hedged.reduce((sum, p) => sum + p.tons * p.priceUsd * factor, 0);
  return Math.round(hedgedCost + (quantity - hedgedTons) * materialUnitPrice(state, 'steel'));
}

export function leadDays(state: GameState, material: Material): number {
  return Math.max(1, Math.round(MATERIAL_LEAD_DAYS[material] * leadTimeFactor(state)));
}

export function isValidOrderQuantity(quantity: number): boolean {
  return Number.isInteger(quantity) && quantity > 0 && quantity <= MAX_ORDER_QUANTITY;
}

/** Bayar di muka, barang tiba setelah waktu kirim; baja memakai kuota hedging dulu. Memutasi draft. */
export function placeOrder(draft: GameState, material: Material, quantity: number): void {
  const cost = orderCost(draft, material, quantity);
  if (material === 'steel') {
    let left = quantity;
    for (const h of [...draft.hedges].sort((a, b) => a.expiresDay - b.expiresDay)) {
      const used = Math.min(left, h.tons);
      h.tons -= used;
      left -= used;
    }
    draft.hedges = draft.hedges.filter((h) => h.tons > 0);
  }
  postTransaction(draft, 'materials', -cost);
  const arrivalDay = draft.day + leadDays(draft, material);
  draft.materialOrders.push({ id: newId(draft, 'o'), material, quantity, arrivalDay });
  addLog(draft, 'materialOrdered', { material, quantity, costUsd: cost, arrivalDay });
}

export function receiveDeliveries(draft: GameState): void {
  const arrived = draft.materialOrders.filter((o) => o.arrivalDay <= draft.day);
  if (arrived.length === 0) return;
  draft.materialOrders = draft.materialOrders.filter((o) => o.arrivalDay > draft.day);
  for (const order of arrived) {
    draft.inventory[order.material] += order.quantity;
    addLog(draft, 'materialArrived', { material: order.material, quantity: order.quantity });
  }
}
