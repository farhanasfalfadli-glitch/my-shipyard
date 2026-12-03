import { MATERIAL_LEAD_DAYS, MATERIAL_PRICES_USD, MAX_ORDER_QUANTITY } from '../data/market';
import { postTransaction } from './finance';
import { newId } from './ids';
import { addLog } from './log';
import type { GameState, Material } from './types';

export function materialUnitPrice(state: GameState, material: Material): number {
  return material === 'steel' ? state.market.steelPrice : MATERIAL_PRICES_USD[material];
}

export function orderCost(state: GameState, material: Material, quantity: number): number {
  return Math.round(materialUnitPrice(state, material) * quantity);
}

export function isValidOrderQuantity(quantity: number): boolean {
  return Number.isInteger(quantity) && quantity > 0 && quantity <= MAX_ORDER_QUANTITY;
}

/** Bayar di muka, barang tiba setelah waktu kirim. Memutasi draft. */
export function placeOrder(draft: GameState, material: Material, quantity: number): void {
  const cost = orderCost(draft, material, quantity);
  postTransaction(draft, 'materials', -cost);
  const arrivalDay = draft.day + MATERIAL_LEAD_DAYS[material];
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
