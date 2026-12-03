import {
  STEEL_ANNUAL_VOLATILITY,
  STEEL_BASE_PRICE_USD,
  STEEL_MAX_FACTOR,
  STEEL_MEAN_REVERSION,
  STEEL_MIN_FACTOR,
} from '../data/market';
import { DAYS_PER_YEAR } from './calendar';
import { nextFloat } from './rng';
import type { GameState } from './types';

/** Langkah acak seragam di [-1, 1) dengan simpangan baku = volatilitas harian. */
const DAILY_STEP = (STEEL_ANNUAL_VOLATILITY / Math.sqrt(DAYS_PER_YEAR)) * Math.sqrt(3);

export function updateSteelPrice(draft: GameState): void {
  const u = nextFloat(draft.rng) * 2 - 1;
  const price = draft.market.steelPrice;
  const next = price * (1 + DAILY_STEP * u) + STEEL_MEAN_REVERSION * (STEEL_BASE_PRICE_USD - price);
  const min = STEEL_BASE_PRICE_USD * STEEL_MIN_FACTOR;
  const max = STEEL_BASE_PRICE_USD * STEEL_MAX_FACTOR;
  draft.market.steelPrice = Math.round(Math.min(max, Math.max(min, next)));
}
