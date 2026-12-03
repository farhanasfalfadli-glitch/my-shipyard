import { describe, expect, it } from 'vitest';
import { chance, createRng, nextFloat, nextInt, nextUint32 } from '../rng';

describe('rng (mulberry32)', () => {
  it('seed sama menghasilkan urutan identik', () => {
    const a = createRng(42);
    const b = createRng(42);
    const seqA = Array.from({ length: 50 }, () => nextUint32(a));
    const seqB = Array.from({ length: 50 }, () => nextUint32(b));
    expect(seqA).toEqual(seqB);
    expect(a).toEqual(b);
  });

  it('seed berbeda menghasilkan urutan berbeda', () => {
    const a = createRng(1);
    const b = createRng(2);
    expect(nextUint32(a)).not.toBe(nextUint32(b));
  });

  it('state bisa diserialisasi dan dilanjutkan', () => {
    const a = createRng(7);
    nextUint32(a);
    const restored = JSON.parse(JSON.stringify(a)) as typeof a;
    expect(nextUint32(restored)).toBe(nextUint32(a));
  });

  it('nextFloat di [0,1) dan rata-rata mendekati 0,5', () => {
    const rng = createRng(123);
    let sum = 0;
    const n = 20_000;
    for (let i = 0; i < n; i++) {
      const x = nextFloat(rng);
      expect(x).toBeGreaterThanOrEqual(0);
      expect(x).toBeLessThan(1);
      sum += x;
    }
    expect(sum / n).toBeCloseTo(0.5, 1);
  });

  it('nextInt inklusif dan mencakup semua nilai', () => {
    const rng = createRng(9);
    const seen = new Set<number>();
    for (let i = 0; i < 1000; i++) seen.add(nextInt(rng, 2, 4));
    expect([...seen].sort()).toEqual([2, 3, 4]);
  });

  it('chance(0) selalu false dan chance(1) selalu true', () => {
    const rng = createRng(5);
    for (let i = 0; i < 100; i++) {
      expect(chance(rng, 0)).toBe(false);
      expect(chance(rng, 1)).toBe(true);
    }
  });
});
