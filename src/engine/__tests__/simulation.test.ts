import { describe, expect, it } from 'vitest';
import { MAX_SKILL } from '../../data/workforce';
import { applyAction } from '../actions';
import { botActions } from '../bot';
import { createNewGame } from '../newGame';
import { tick } from '../tick';
import type { GameState } from '../types';

const YEARS = 3;

function assertSane(s: GameState): void {
  const where = `hari ${String(s.day)}`;
  expect(Number.isSafeInteger(s.company.cash), `kas ${where}`).toBe(true);
  for (const [m, v] of Object.entries(s.inventory)) {
    expect(Number.isFinite(v) && v >= 0, `stok ${m} ${where}`).toBe(true);
  }
  for (const g of s.workforce) {
    expect(Number.isInteger(g.count) && g.count >= 0, `pekerja ${where}`).toBe(true);
    expect(g.morale >= 0 && g.morale <= 100, `moral ${where}`).toBe(true);
    expect(g.skill >= 1 && g.skill <= MAX_SKILL, `skill ${where}`).toBe(true);
  }
  for (const r of Object.values(s.company.reputation)) {
    expect(r >= 0 && r <= 100, `reputasi ${where}`).toBe(true);
  }
  for (const p of s.projects) {
    expect(Number.isFinite(p.stageHoursDone) && p.stageHoursDone >= 0, `jam ${where}`).toBe(true);
    expect(
      Number.isSafeInteger(p.paidUsd) && p.paidUsd <= p.contractValueUsd,
      `bayar ${where}`,
    ).toBe(true);
  }
  for (const l of s.loans) expect(l.principalUsd > 0, `pinjaman ${where}`).toBe(true);
  for (const e of s.ledger) expect(Number.isSafeInteger(e.amount), `ledger ${where}`).toBe(true);
  expect(Number.isFinite(s.market.steelPrice) && s.market.steelPrice > 0).toBe(true);
}

function simulate(seed: number): GameState {
  let s = createNewGame(seed, `Bot ${String(seed)}`);
  for (let day = 0; day < 365 * YEARS && !s.gameOver; day++) {
    for (const action of botActions(s)) s = applyAction(s, action);
    s = tick(s);
    assertSane(s);
  }
  return s;
}

describe(`simulasi ${String(YEARS)} tahun dengan bot`, () => {
  for (const seed of [1, 2, 3]) {
    it(
      `seed ${String(seed)}: tanpa exception, NaN, atau angka mustahil`,
      { timeout: 120_000 },
      () => {
        const s = simulate(seed);
        // Bot yang wajar seharusnya bertahan dan menyerahkan kapal.
        expect(s.gameOver).toBeNull();
        expect(s.day).toBe(365 * YEARS);
        expect(s.log.length).toBeGreaterThan(0);
        const delivered = s.log.filter((e) => e.kind === 'projectDelivered').length;
        expect(
          delivered + s.projects.filter((p) => p.status === 'delivered').length,
        ).toBeGreaterThan(0);
        // M5: progres level & riset berjalan (lihat docs/BALANCING.md).
        expect(s.progression.level).toBeGreaterThanOrEqual(5);
        expect(s.research.done.length).toBeGreaterThanOrEqual(3);
      },
    );
  }
});
