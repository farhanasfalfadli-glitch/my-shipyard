import { produce } from 'immer';
import { createNewGame } from '../newGame';
import { tick } from '../tick';
import type { GameState, Tender } from '../types';

export function run(state: GameState, days: number): GameState {
  let s = state;
  for (let i = 0; i < days; i++) s = tick(s);
  return s;
}

export function runUntil(
  state: GameState,
  done: (s: GameState) => boolean,
  maxDays = 2000,
): GameState {
  let s = state;
  for (let i = 0; i < maxDays && !done(s); i++) s = tick(s);
  return s;
}

export function firstTugboatTender(state: GameState): Tender {
  const tender = state.tenders.find((t) => t.kind === 'newbuild' && t.shipType === 'tugboat');
  if (!tender) throw new Error('tidak ada tender tugboat');
  return tender;
}

/** Game baru dengan material melimpah (untuk menguji produksi tanpa urusan pengadaan). */
export function richGame(seed = 1): GameState {
  return produce(createNewGame(seed, 'Uji'), (d) => {
    d.inventory = { steel: 100_000, machinery: 10_000, electronics: 10_000, paint: 10_000 };
  });
}
