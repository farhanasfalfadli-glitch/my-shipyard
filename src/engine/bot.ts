import { eventById } from './events';
import { capableBerths } from './facilities';
import { loanAvailable } from './loans';
import { orderCost } from './materials';
import { materialShortfall } from './production';
import { bidBlocker } from './tender';
import { RESEARCH } from '../data/research';
import { LOCATION_ORDER, LOCATIONS } from '../data/locations';
import { researchBlocker } from './research';
import { locationBlocker } from './locations';
import type { GameState, Material, PlayerAction } from './types';

const MATERIALS: readonly Material[] = ['steel', 'machinery', 'electronics', 'paint'];
const BOT_BID_PRICE_RATIO = 0.95;
const BOT_MIN_CASH_TO_BID = 1_000_000;
const BOT_LOAN_TRIGGER = 1_000_000;
const BOT_LOAN_AMOUNT = 2_000_000;
const BOT_REPAY_ABOVE = 12_000_000;
/** Riset/ekspansi hanya bila kas tetap di atas cadangan ini setelah membayar. */
const BOT_RESERVE = 15_000_000;

/**
 * Bot sederhana untuk simulasi panjang & balancing: menawar tender yang bisa dikerjakan,
 * memesan kekurangan material, menjawab event/variation, meminjam saat kas tipis.
 */
export function botActions(state: GameState): PlayerAction[] {
  const actions: PlayerAction[] = [];
  if (state.gameOver) return actions;

  if (state.pendingEvent) {
    const event = eventById(state.pendingEvent.id);
    const last = Math.max(0, (event?.options.length ?? 1) - 1);
    actions.push({ type: 'answerEvent', optionIndex: state.company.cash > 2_000_000 ? 0 : last });
  }

  for (const p of state.projects) {
    if (p.status === 'active' && p.variation?.status === 'offered') {
      actions.push({ type: 'answerVariation', projectId: p.id, accept: true });
    }
  }

  const active = state.projects.filter((p) => p.status === 'active').length;
  const pendingBids = state.tenders.filter((t) => t.bid).length;
  for (const t of state.tenders) {
    if (t.bid || bidBlocker(state, t) !== null) continue;
    const capacity = Math.max(1, capableBerths(state, t.shipType).length) * 2;
    if (active + pendingBids >= capacity || state.company.cash < BOT_MIN_CASH_TO_BID) break;
    actions.push({
      type: 'bid',
      tenderId: t.id,
      priceUsd: Math.round(t.referencePriceUsd * BOT_BID_PRICE_RATIO),
      durationDays: t.durationDays,
    });
    break;
  }

  const shortfall = materialShortfall(state);
  let budget = state.company.cash;
  for (const m of MATERIALS) {
    const qty = Math.min(shortfall[m], 100_000);
    if (qty <= 0) continue;
    const cost = orderCost(state, m, qty);
    if (cost <= budget) {
      actions.push({ type: 'orderMaterial', material: m, quantity: qty });
      budget -= cost;
    }
  }

  // M5: riset termurah yang tersedia, lalu buka lokasi berikutnya, selama kas tetap aman.
  if (!state.research.active) {
    const next = RESEARCH.filter((r) => researchBlocker(state, r.id) === null).sort(
      (a, b) => a.costUsd - b.costUsd,
    )[0];
    if (next && state.company.cash - next.costUsd > BOT_RESERVE)
      actions.push({ type: 'startResearch', researchId: next.id });
  }
  const location = LOCATION_ORDER.find((id) => locationBlocker(state, id) === null);
  if (location && state.company.cash - LOCATIONS[location].openCostUsd > BOT_RESERVE * 2)
    actions.push({ type: 'openLocation', locationId: location });

  if (state.company.cash < BOT_LOAN_TRIGGER) {
    for (let tier = 0; tier < 3; tier++) {
      const amount = Math.min(BOT_LOAN_AMOUNT, loanAvailable(state, tier));
      if (amount > 0) {
        actions.push({ type: 'takeLoan', tier, amountUsd: amount });
        break;
      }
    }
  } else if (state.company.cash > BOT_REPAY_ABOVE) {
    const loan = [...state.loans].sort((a, b) => b.ratePerYear - a.ratePerYear)[0];
    if (loan) actions.push({ type: 'repayLoan', loanId: loan.id, amountUsd: loan.principalUsd });
  }
  return actions;
}
