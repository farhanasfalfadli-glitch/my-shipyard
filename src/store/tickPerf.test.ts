import { produce } from 'immer';
import { describe, expect, it } from 'vitest';
import { createNewGame, tick, type GameState } from '../engine';
import { startProject } from '../engine/production';

/** Rata-rata ms per tick untuk `days` hari. */
function msPerTick(state: GameState, days: number): number {
  let s = state;
  const t0 = performance.now();
  for (let i = 0; i < days; i++) s = tick(s);
  return (performance.now() - t0) / days;
}

describe('kinerja tick', () => {
  it('setahun game cukup cepat (< 5 ms/tick)', () => {
    expect(msPerTick(createNewGame(7, 'Cepat'), 365)).toBeLessThan(5);
  });

  it('20 proyek aktif: tick tetap < 10 ms (10x = 10 tick/detik)', () => {
    const base = createNewGame(7, 'Sibuk', 'sandbox');
    const template = base.tenders[0];
    if (!template) throw new Error('tidak ada tender');
    const busy = produce(base, (d) => {
      d.inventory = { steel: 1_000_000, machinery: 100_000, electronics: 100_000, paint: 100_000 };
      for (let i = 0; i < 20; i++) {
        startProject(
          d,
          { ...template, id: `perf-${String(i)}` },
          { priceUsd: template.referencePriceUsd, durationDays: template.durationDays },
        );
      }
    });
    expect(busy.projects.filter((p) => p.status === 'active')).toHaveLength(20);
    expect(msPerTick(busy, 120)).toBeLessThan(10);
  });
});
