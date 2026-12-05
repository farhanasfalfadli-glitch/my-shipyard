import { produce } from 'immer';
import { EVENTS } from '../../data/events';
import { createNewGame } from '../newGame';
import { tick } from '../tick';
import type { FacilityKind, GameState, Tender } from '../types';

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

/** Tambah gedung jadi (sudah tersambung jalan utama y=16) untuk menguji departemen. */
export function withFacility(
  state: GameState,
  kind: FacilityKind,
  x = 26,
  y = 17,
  level = 1,
): GameState {
  return produce(state, (d) => {
    d.facilities.push({
      id: `test-${kind}-${String(d.facilities.length)}`,
      kind,
      locationId: 'batam',
      level,
      x,
      y,
      rotated: false,
      constructionDaysLeft: 0,
      investedUsd: 500_000,
      downDays: 0,
    });
  });
}

/** Matikan event acak (semua cooldown sangat jauh) agar test fokus pada satu mekanisme. */
export function noEvents(state: GameState): GameState {
  return produce(state, (d) => {
    for (const e of EVENTS) d.eventCooldowns[e.id] = Number.MAX_SAFE_INTEGER;
  });
}

/** Naikkan level galangan agar semua fasilitas/kapal yang dikunci level terbuka. */
export function atLevel(state: GameState, level: number): GameState {
  return produce(state, (d) => {
    d.progression.level = level;
  });
}
