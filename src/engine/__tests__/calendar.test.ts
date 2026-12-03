import { describe, expect, it } from 'vitest';
import { START_YEAR } from '../../data/time';
import { dayToDate, monthIndex } from '../calendar';

describe('calendar', () => {
  it('hari 0 = 1 Januari tahun awal', () => {
    expect(dayToDate(0)).toEqual({ year: START_YEAR, month: 1, dayOfMonth: 1 });
  });

  it('pergantian bulan dan tahun benar', () => {
    expect(dayToDate(30)).toEqual({ year: START_YEAR, month: 1, dayOfMonth: 31 });
    expect(dayToDate(31)).toEqual({ year: START_YEAR, month: 2, dayOfMonth: 1 });
    expect(dayToDate(58)).toEqual({ year: START_YEAR, month: 2, dayOfMonth: 28 });
    expect(dayToDate(59)).toEqual({ year: START_YEAR, month: 3, dayOfMonth: 1 });
    expect(dayToDate(364)).toEqual({ year: START_YEAR, month: 12, dayOfMonth: 31 });
    expect(dayToDate(365)).toEqual({ year: START_YEAR + 1, month: 1, dayOfMonth: 1 });
  });

  it('monthIndex berurutan lintas tahun', () => {
    expect(monthIndex(0)).toBe(0);
    expect(monthIndex(31)).toBe(1);
    expect(monthIndex(364)).toBe(11);
    expect(monthIndex(365)).toBe(12);
  });
});
