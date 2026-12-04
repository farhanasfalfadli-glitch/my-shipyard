import { describe, expect, it } from 'vitest';
import { STEEL_BASE_PRICE_USD, STEEL_MAX_FACTOR, STEEL_MIN_FACTOR } from '../../data/market';
import { createNewGame } from '../newGame';
import { tick } from '../tick';

describe('harga baja (random walk ber-seed)', () => {
  it('berubah, tetap bilangan bulat, dan dalam batas', () => {
    let s = createNewGame(2024, 'A');
    const prices = new Set<number>();
    for (let i = 0; i < 365 * 5; i++) {
      s = tick(s);
      const p = s.market.steelPrice;
      prices.add(p);
      expect(Number.isInteger(p)).toBe(true);
      expect(p).toBeGreaterThanOrEqual(STEEL_BASE_PRICE_USD * STEEL_MIN_FACTOR);
      expect(p).toBeLessThanOrEqual(STEEL_BASE_PRICE_USD * STEEL_MAX_FACTOR);
    }
    expect(prices.size).toBeGreaterThan(50);
  });

  it('volatilitas setahun kira-kira ±30% (rata-rata banyak seed)', () => {
    const changes: number[] = [];
    for (let seed = 1; seed <= 40; seed++) {
      let s = createNewGame(seed, 'A');
      for (let i = 0; i < 365; i++) s = tick(s);
      changes.push(Math.abs(s.market.steelPrice / STEEL_BASE_PRICE_USD - 1));
    }
    const mean = changes.reduce((a, b) => a + b, 0) / changes.length;
    expect(mean).toBeGreaterThan(0.08);
    expect(mean).toBeLessThan(0.4);
  }, 30_000);
});
