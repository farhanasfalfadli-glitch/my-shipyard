import { CASH_CAUTION_DAYS, CASH_WARNING_DAYS } from '../data/economy';
import { FACILITIES } from '../data/facilities';
import { LOCATIONS } from '../data/locations';
import { ROLES } from '../data/roles';
import { monthIndex } from './calendar';
import { BANKRUPTCY_DAYS } from '../data/finance';
import { LEDGER_MONTHS_KEPT } from './constants';
import { wageFactor } from './departments';
import { headSalaries } from './heads';
import { dailyInterest } from './loans';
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
  /** Upah pekerja (× lembur/kebijakan) + gaji kepala departemen. */
  wages: number;
  facilities: number;
  interest: number;
  total: number;
}

export function dailyCosts(state: GameState): DailyCosts {
  const base = state.workforce.reduce((sum, g) => sum + dailyWageOf(g), 0);
  const wages = Math.round(base * wageFactor(state)) + headSalaries(state);
  const facilities = state.facilities.reduce((sum, f) => sum + dailyCostOfFacility(f), 0);
  const interest = dailyInterest(state);
  return { wages, facilities, interest, total: wages + facilities + interest };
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
  postTransaction(draft, 'interest', -costs.interest);
}

/** Kategori yang bukan penghasilan kena pajak (arus pinjaman, pajak itu sendiri). */
const NON_TAXABLE: readonly LedgerCategory[] = ['loan', 'tax'];

/** Laba kena pajak satu bulan. */
export function taxableIncome(state: GameState, month: number): number {
  return state.ledger
    .filter((e) => e.month === month && !NON_TAXABLE.includes(e.category))
    .reduce((sum, e) => sum + e.amount, 0);
}

/** Awal bulan: pajak penghasilan atas laba bulan lalu, tarif lokasi kantor pusat (brief §3.8). */
export function payMonthlyTax(draft: GameState): void {
  const month = monthIndex(draft.day) - 1;
  const profit = taxableIncome(draft, month);
  const hq = draft.locations[0];
  if (profit <= 0 || hq === undefined) return;
  const tax = Math.round(profit * LOCATIONS[hq].taxRate);
  if (tax <= 0) return;
  postTransaction(draft, 'tax', -tax);
  addLog(draft, 'taxPaid', { taxUsd: tax });
}

/** Kalah (brief §3.10): kas negatif 60 hari berturut-turut → bangkrut. */
export function checkBankruptcy(draft: GameState): void {
  if (draft.company.cash >= 0) {
    draft.negativeCashDays = 0;
    return;
  }
  draft.negativeCashDays += 1;
  if (draft.negativeCashDays === 1 || draft.negativeCashDays === BANKRUPTCY_DAYS - 15) {
    addLog(draft, 'cashNegative', { days: BANKRUPTCY_DAYS - draft.negativeCashDays }, true);
  }
  if (draft.negativeCashDays >= BANKRUPTCY_DAYS) {
    draft.gameOver = { day: draft.day, reason: 'bankrupt' };
    addLog(draft, 'bankrupt', {}, true);
  }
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
