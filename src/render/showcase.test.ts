import { describe, expect, it } from 'vitest';
import { FACILITIES } from '../data/facilities';
import { STARTING_LOCATION } from '../data/economy';
import { footprint, isConnected, mapOf, projectProgress } from '../engine';
import { showcaseState } from './showcase';

describe('galangan pamer layar judul', () => {
  const s = showcaseState();
  const map = mapOf(s, STARTING_LOCATION);
  const roads = new Set(map.roads);

  it('semua gedung di lahan milik, tidak saling tumpang tindih, dan tidak menimpa jalan', () => {
    const taken = new Map<number, string>();
    for (const f of s.facilities) {
      const r = footprint(f);
      for (let y = r.y; y < r.y + r.h; y++) {
        for (let x = r.x; x < r.x + r.w; x++) {
          const i = y * map.width + x;
          expect(
            x < map.landWidth && y < 32,
            `${f.kind} di luar lahan (${String(x)},${String(y)})`,
          ).toBe(true);
          expect(roads.has(i), `${f.kind} menimpa jalan (${String(x)},${String(y)})`).toBe(false);
          expect(
            taken.get(i),
            `${f.kind} tumpang tindih (${String(x)},${String(y)})`,
          ).toBeUndefined();
          taken.set(i, f.kind);
        }
      }
    }
  });

  it('semua gedung tersambung jalan; dok & slipway menempel dermaga', () => {
    for (const f of s.facilities) {
      expect(isConnected(s, f), `${f.kind} tidak tersambung jalan`).toBe(true);
      if (FACILITIES[f.kind].waterfront) {
        const r = footprint(f);
        expect(r.x + r.w, `${f.kind} tidak di tepi air`).toBe(map.landWidth);
      }
    }
  });

  it('ada kapal di beberapa tahap berbeda dan galangan ramai pekerja', () => {
    const stages = new Set(s.projects.map((p) => Math.floor(projectProgress(p) * 6)));
    expect(s.projects).toHaveLength(4);
    expect(stages.size).toBeGreaterThanOrEqual(3);
    expect(s.workforce.reduce((n, g) => n + g.count, 0)).toBeGreaterThan(400);
  });
});
