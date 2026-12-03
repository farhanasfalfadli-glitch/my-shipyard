import { describe, expect, it } from 'vitest';
import { applyAction } from '../actions';
import { createNewGame } from '../newGame';
import { tick } from '../tick';
import type { GameState, PlayerAction } from '../types';

const SCRIPT: ReadonlyMap<number, PlayerAction> = new Map([
  [10, { type: 'hire', role: 'welder', count: 5 }],
  [50, { type: 'hire', role: 'engineer', count: 2 }],
  [120, { type: 'fire', role: 'painter', count: 2 }],
  [200, { type: 'renameCompany', name: 'Determinism Marine' }],
]);

function simulate(seed: number, days: number): GameState {
  let s = createNewGame(seed, 'Seeded Yard');
  for (let day = 0; day < days; day++) {
    const action = SCRIPT.get(day);
    if (action) s = applyAction(s, action);
    s = tick(s);
  }
  return s;
}

describe('determinisme (brief §4.4)', () => {
  it('seed + urutan action sama → state identik setelah 365 tick', () => {
    const a = simulate(20261203, 365);
    const b = simulate(20261203, 365);
    expect(a.day).toBe(365);
    expect(JSON.stringify(a)).toBe(JSON.stringify(b));
  });

  it('seed berbeda → pasar berbeda', () => {
    expect(simulate(1, 365).market.steelPrice).not.toBe(simulate(2, 365).market.steelPrice);
  });

  it('melanjutkan dari state hasil JSON memberi hasil yang sama', () => {
    const half = simulate(77, 180);
    const restored = JSON.parse(JSON.stringify(half)) as GameState;
    let x = half;
    let y = restored;
    for (let i = 0; i < 185; i++) {
      x = tick(x);
      y = tick(y);
    }
    expect(JSON.stringify(y)).toBe(JSON.stringify(x));
  });
});
