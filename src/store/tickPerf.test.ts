import { describe, expect, it } from 'vitest';
import { createNewGame, tick } from '../engine';

describe('kinerja tick', () => {
  it('setahun game cukup cepat (< 5 ms/tick)', () => {
    let s = createNewGame(7, 'Cepat');
    const t0 = performance.now();
    for (let i = 0; i < 365; i++) s = tick(s);
    expect((performance.now() - t0) / 365).toBeLessThan(5);
  });
});
