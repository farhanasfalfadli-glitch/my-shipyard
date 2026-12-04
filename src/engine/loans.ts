import { produce } from 'immer';
import { DAYS_PER_YEAR_INTEREST, HEDGE_MAX_TONS, HEDGE_OPTIONS, LOAN_TIERS } from '../data/finance';
import { departmentValue } from './departments';
import { postTransaction } from './finance';
import { newId } from './ids';
import { addLog } from './log';
import { headquartersRegion } from './reputation';
import type { GameState } from './types';

/** Nilai aset untuk limit pinjaman = total investasi gedung. */
export function assetValue(state: GameState): number {
  return state.facilities.reduce((sum, f) => sum + f.investedUsd, 0);
}

export function loanRate(state: GameState, tier: number): number {
  const base = LOAN_TIERS[tier]?.ratePerYear ?? 0;
  return Math.max(0.01, base + departmentValue(state, 'finance'));
}

export function loanLimit(state: GameState, tier: number): number {
  const t = LOAN_TIERS[tier];
  if (!t) return 0;
  if (state.company.reputation[headquartersRegion(state)] < t.minReputation) return 0;
  return Math.round(t.baseLimitUsd + t.assetFraction * assetValue(state));
}

export function loanOutstanding(state: GameState, tier?: number): number {
  return state.loans
    .filter((l) => tier === undefined || l.tier === tier)
    .reduce((sum, l) => sum + l.principalUsd, 0);
}

export function loanAvailable(state: GameState, tier: number): number {
  return Math.max(0, loanLimit(state, tier) - loanOutstanding(state, tier));
}

export function takeLoan(state: GameState, tier: number, amountUsd: number): GameState {
  if (!Number.isInteger(amountUsd) || amountUsd <= 0) return state;
  if (amountUsd > loanAvailable(state, tier)) return state;
  return produce(state, (draft) => {
    draft.loans.push({
      id: newId(draft, 'l'),
      tier,
      principalUsd: amountUsd,
      ratePerYear: loanRate(draft, tier),
      takenDay: draft.day,
    });
    postTransaction(draft, 'loan', amountUsd);
    addLog(draft, 'loanTaken', { amountUsd, tier: tier + 1 });
  });
}

export function repayLoan(state: GameState, loanId: string, amountUsd: number): GameState {
  const loan = state.loans.find((l) => l.id === loanId);
  if (!loan || !Number.isInteger(amountUsd) || amountUsd <= 0) return state;
  const amount = Math.min(amountUsd, loan.principalUsd);
  if (amount > state.company.cash) return state;
  return produce(state, (draft) => {
    const l = draft.loans.find((x) => x.id === loanId);
    if (!l) return;
    l.principalUsd -= amount;
    if (l.principalUsd === 0) draft.loans = draft.loans.filter((x) => x.id !== loanId);
    postTransaction(draft, 'loan', -amount);
    addLog(draft, 'loanRepaid', { amountUsd: amount });
  });
}

export function dailyInterest(state: GameState): number {
  return state.loans.reduce(
    (sum, l) => sum + Math.round((l.principalUsd * l.ratePerYear) / DAYS_PER_YEAR_INTEREST),
    0,
  );
}

export function accrueInterest(draft: GameState): void {
  postTransaction(draft, 'interest', -dailyInterest(draft));
}

// ---------------------------------------------------------------- hedging

export function hedgeCost(state: GameState, tons: number, days: number): number | null {
  const option = HEDGE_OPTIONS.find((o) => o.days === days);
  if (!option || !Number.isInteger(tons) || tons <= 0 || tons > HEDGE_MAX_TONS) return null;
  return Math.round(tons * state.market.steelPrice * option.premium);
}

/** Kunci harga baja saat ini untuk `tons` ton selama `days` hari; premi dibayar di muka. */
export function buyHedge(state: GameState, tons: number, days: number): GameState {
  const cost = hedgeCost(state, tons, days);
  if (cost === null || cost > state.company.cash) return state;
  return produce(state, (draft) => {
    draft.hedges.push({
      id: newId(draft, 'g'),
      tons,
      priceUsd: draft.market.steelPrice,
      expiresDay: draft.day + days,
    });
    postTransaction(draft, 'materials', -cost);
    addLog(draft, 'hedgeBought', { tons, priceUsd: draft.market.steelPrice, costUsd: cost });
  });
}

export function hedgedTons(state: GameState): number {
  return state.hedges.reduce((sum, h) => sum + h.tons, 0);
}

export function expireHedges(draft: GameState): void {
  draft.hedges = draft.hedges.filter((h) => h.expiresDay > draft.day && h.tons > 0);
}
