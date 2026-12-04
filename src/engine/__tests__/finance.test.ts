import { describe, expect, it } from 'vitest';
import { STARTING_CASH_USD } from '../../data/economy';
import { createNewGame } from '../newGame';
import { cashRunwayDays, cashStatus, dailyCosts, monthNet } from '../finance';
import { tick } from '../tick';
import type { GameState } from '../types';

function run(state: GameState, days: number): GameState {
  let s = state;
  for (let i = 0; i < days; i++) s = tick(s);
  return s;
}

describe('finance', () => {
  it('biaya harian awal = gaji + fasilitas sesuai data', () => {
    const costs = dailyCosts(createNewGame(1, 'A'));
    // Gaji: 20×40 + 10×40 + 5×45 + 5×35 + 3×90 + 1×150 + 2×70 + 1×60
    expect(costs.wages).toBe(2_220);
    // Fasilitas: slipway S 1.500 + gudang 400 + kantor pusat lv1 300 + gardu 100 + kompresor 80
    expect(costs.facilities).toBe(2_380);
    expect(costs.total).toBe(4_600);
  });

  it('kas berkurang tepat sebesar biaya harian setiap tick', () => {
    const start = createNewGame(1, 'A');
    const { total } = dailyCosts(start);
    expect(tick(start).company.cash).toBe(STARTING_CASH_USD - total);
    expect(run(start, 30).company.cash).toBe(STARTING_CASH_USD - 30 * total);
  });

  it('kas selalu bilangan bulat', () => {
    expect(Number.isInteger(run(createNewGame(3, 'A'), 100).company.cash)).toBe(true);
  });

  it('ledger mencatat per bulan per kategori dan dipangkas ke 24 bulan', () => {
    const s = run(createNewGame(1, 'A'), 31);
    const { wages, facilities } = dailyCosts(s);
    expect(s.ledger).toContainEqual({ month: 0, category: 'wages', amount: -wages * 30 });
    expect(s.ledger).toContainEqual({ month: 0, category: 'facilities', amount: -facilities * 30 });
    expect(monthNet(s, 0)).toBe(-(wages + facilities) * 30);

    const long = run(createNewGame(1, 'A'), 365 * 3);
    const months = new Set(long.ledger.map((e) => e.month));
    expect(months.size).toBeLessThanOrEqual(24);
    expect(Math.min(...months)).toBeGreaterThan(0);
  });

  it('log akhir bulan berisi laba/rugi bersih bulan yang ditutup', () => {
    const s = run(createNewGame(1, 'A'), 31);
    const entry = s.log.find((e) => e.kind === 'monthEnd');
    expect(entry?.day).toBe(31);
    expect(entry?.params['netUsd']).toBe(monthNet(s, 0));
  });

  it('peringatan kas menipis: penting (auto-pause), sekali saja', () => {
    const start = createNewGame(1, 'A');
    const { total } = dailyCosts(start);
    const poor: GameState = { ...start, company: { ...start.company, cash: total * 31 } };
    expect(cashStatus(poor)).toBe('caution');
    expect(cashRunwayDays(poor)).toBe(31);
    const s = run(poor, 5);
    const warnings = s.log.filter((e) => e.kind === 'cashLow');
    expect(warnings).toHaveLength(1);
    expect(warnings[0]?.important).toBe(true);
    expect(cashStatus(s)).toBe('danger');
  });
});
