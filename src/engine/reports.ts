import { BERTH_RANK } from '../data/facilities';
import { monthIndex } from './calendar';
import type { Facility, GameState, LedgerCategory, Project } from './types';

export const LEDGER_CATEGORIES: readonly LedgerCategory[] = [
  'contractPayment',
  'sale',
  'wages',
  'facilities',
  'materials',
  'construction',
  'hiring',
  'severance',
  'penalty',
  'interest',
  'loan',
  'event',
  'research',
  'tax',
  'expansion',
  'reward',
];

export interface MonthReport {
  month: number;
  /** Pemasukan (≥ 0). */
  income: number;
  /** Pengeluaran sebagai angka positif. */
  expense: number;
  net: number;
  /** Kas pada akhir bulan (bulan berjalan = kas saat ini). */
  cashEnd: number;
}

/** Ringkasan arus kas per bulan untuk `months` bulan terakhir (termasuk bulan berjalan). */
export function monthlyReport(state: GameState, months = 12): MonthReport[] {
  const current = monthIndex(state.day);
  const first = Math.max(0, current - months + 1);
  const rows: MonthReport[] = [];
  let cashEnd = state.company.cash;
  for (let month = current; month >= first; month--) {
    let income = 0;
    let expense = 0;
    for (const e of state.ledger) {
      if (e.month !== month) continue;
      if (e.amount >= 0) income += e.amount;
      else expense -= e.amount;
    }
    const net = income - expense;
    rows.push({ month, income, expense, net, cashEnd });
    cashEnd -= net;
  }
  return rows.reverse();
}

/** Laba-rugi per kategori untuk satu bulan (biaya bernilai negatif). */
export function profitAndLoss(state: GameState, month: number): Record<LedgerCategory, number> {
  const result = Object.fromEntries(LEDGER_CATEGORIES.map((c) => [c, 0])) as Record<
    LedgerCategory,
    number
  >;
  for (const e of state.ledger) {
    if (e.month === month) result[e.category] += e.amount;
  }
  return result;
}

export interface BerthRow {
  berth: Facility;
  /** Proyek aktif yang sedang memakai berth ini. */
  projects: Project[];
}

/** Baris Gantt: tiap slipway/dock milik pemain + proyek yang sedang memakainya. */
export function berthSchedule(state: GameState): { rows: BerthRow[]; waiting: Project[] } {
  const active = state.projects.filter((p) => p.status === 'active');
  const rows = state.facilities
    .filter((f) => (BERTH_RANK[f.kind] ?? 0) > 0)
    .sort(
      (a, b) => (BERTH_RANK[a.kind] ?? 0) - (BERTH_RANK[b.kind] ?? 0) || a.id.localeCompare(b.id),
    )
    .map((berth) => ({ berth, projects: active.filter((p) => p.berthId === berth.id) }));
  return { rows, waiting: active.filter((p) => p.berthId === null) };
}
