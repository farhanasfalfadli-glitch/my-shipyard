import { CASH_CAUTION_DAYS, CASH_WARNING_DAYS } from '../data/economy';
import { FACILITIES } from '../data/facilities';
import { LOCATIONS } from '../data/locations';
import { ROLES } from '../data/roles';
import { monthIndex } from './calendar';
import { LEDGER_MONTHS_KEPT } from './constants';
import { addLog } from './log';
import type { Facility, GameState, LedgerCategory, WorkGroup } from './types';

export function dailyWageOf(group: WorkGroup): number {
  return Math.round(
    group.count * ROLES[group.role].dailyWageUsd * LOCATIONS[group.locationId].wageMultiplier,
  );
}

/** Biaya harian gedung. Gedung yang baru dibangun belum berbiaya; yang di-upgrade tetap membayar level lamanya. */
export function dailyCostOfFacility(facility: Facility): number {
  const building = facility.constructionDaysLeft > 0;
  const level = building ? facility.level - 1 : facility.level;
  return FACILITIES[facility.kind].dailyCostUsd * Math.max(0, level);
}

export interface DailyCosts {
  wages: number;
  facilities: number;
  total: number;
}

export function dailyCosts(state: GameState): DailyCosts {
  const wages = state.workforce.reduce((sum, g) => sum + dailyWageOf(g), 0);
  const facilities = state.facilities.reduce((sum, f) => sum + dailyCostOfFacility(f), 0);
  return { wages, facilities, total: wages + facilities };
}

/** Berapa hari kas cukup untuk biaya harian sekarang. `Infinity` jika tidak ada biaya. */
export function cashRunwayDays(state: GameState): number {
  const { total } = dailyCosts(state);
  if (total <= 0) return Number.POSITIVE_INFINITY;
  return Math.max(0, Math.floor(state.company.cash / total));
}

export type CashStatus = 'ok' | 'caution' | 'danger';

export function cashStatus(state: GameState): CashStatus {
  const runway = cashRunwayDays(state);
  if (runway < CASH_WARNING_DAYS) return 'danger';
  if (runway < CASH_CAUTION_DAYS) return 'caution';
  return 'ok';
}

/** Catat arus kas (biaya negatif) ke kas dan ledger bulan berjalan. */
export function postTransaction(draft: GameState, category: LedgerCategory, amount: number): void {
  if (amount === 0) return;
  draft.company.cash += amount;
  const month = monthIndex(draft.day);
  const entry = draft.ledger.find((e) => e.month === month && e.category === category);
  if (entry) {
    entry.amount += amount;
  } else {
    draft.ledger.push({ month, category, amount });
  }
  const oldest = month - LEDGER_MONTHS_KEPT + 1;
  if (draft.ledger.some((e) => e.month < oldest)) {
    draft.ledger = draft.ledger.filter((e) => e.month >= oldest);
  }
}

export function monthNet(state: GameState, month: number): number {
  return state.ledger.filter((e) => e.month === month).reduce((sum, e) => sum + e.amount, 0);
}

export function applyDailyCosts(draft: GameState): void {
  const costs = dailyCosts(draft);
  postTransaction(draft, 'wages', -costs.wages);
  postTransaction(draft, 'facilities', -costs.facilities);
}

/** Event penting (auto-pause) saat kas pertama kali turun di bawah ambang merah. */
export function checkCashWarning(draft: GameState): void {
  const danger = cashStatus(draft) === 'danger';
  if (danger && !draft.flags.cashLowWarned) {
    draft.flags.cashLowWarned = true;
    addLog(draft, 'cashLow', { days: cashRunwayDays(draft) }, true);
  } else if (!danger && draft.flags.cashLowWarned) {
    draft.flags.cashLowWarned = false;
  }
}
