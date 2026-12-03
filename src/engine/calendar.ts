import { START_YEAR } from '../data/time';

/** Kalender game: 365 hari per tahun, tanpa tahun kabisat (sederhana dan deterministik). */
const MONTH_DAYS = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31] as const;
export const DAYS_PER_YEAR = 365;

export interface GameDate {
  year: number;
  /** 1–12 */
  month: number;
  /** 1–31 */
  dayOfMonth: number;
}

export function dayToDate(day: number): GameDate {
  const year = START_YEAR + Math.floor(day / DAYS_PER_YEAR);
  let rest = day % DAYS_PER_YEAR;
  let month = 0;
  for (const length of MONTH_DAYS) {
    if (rest < length) break;
    rest -= length;
    month += 1;
  }
  return { year, month: month + 1, dayOfMonth: rest + 1 };
}

/** Indeks bulan sejak awal game (bulan pertama = 0). */
export function monthIndex(day: number): number {
  const date = dayToDate(day);
  return (date.year - START_YEAR) * 12 + (date.month - 1);
}
