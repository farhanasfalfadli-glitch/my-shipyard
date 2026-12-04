import {
  ALL_SAVE_SLOTS,
  AUTOSAVE_INTERVAL_DAYS,
  AUTOSAVE_SLOT,
  SAVE_STORAGE_PREFIX,
  type SaveSlot,
} from '../data/saves';
import { parseSave, serializeGame, type GameState, type SaveError, type SaveMeta } from '../engine';
import type { GameStore } from './gameStore';

export type SlotInfo =
  | { slot: SaveSlot; status: 'empty' }
  | { slot: SaveSlot; status: 'ok'; meta: SaveMeta }
  | { slot: SaveSlot; status: 'error'; error: SaveError };

export type LoadResult = { ok: true; state: GameState } | { ok: false; error: SaveError };

/** Penyimpanan bawaan browser; `null` jika tidak tersedia (mis. diblokir). */
function defaultStorage(): Storage | null {
  try {
    return globalThis.localStorage;
  } catch {
    return null;
  }
}

const keyOf = (slot: SaveSlot) => `${SAVE_STORAGE_PREFIX}${slot}`;

export function listSlots(storage: Storage | null = defaultStorage()): SlotInfo[] {
  return ALL_SAVE_SLOTS.map((slot) => {
    const text = storage?.getItem(keyOf(slot)) ?? null;
    if (text === null) return { slot, status: 'empty' };
    const parsed = parseSave(text);
    return parsed.ok
      ? { slot, status: 'ok', meta: parsed.meta }
      : { slot, status: 'error', error: parsed.error };
  });
}

/** Simpan ke slot. Mengembalikan `false` jika penyimpanan penuh/diblokir. */
export function writeSlot(
  slot: SaveSlot,
  state: GameState,
  storage: Storage | null = defaultStorage(),
  now: number = Date.now(),
): boolean {
  if (!storage) return false;
  try {
    storage.setItem(keyOf(slot), serializeGame(state, now));
    return true;
  } catch {
    return false;
  }
}

export function readSlot(slot: SaveSlot, storage: Storage | null = defaultStorage()): LoadResult {
  const text = storage?.getItem(keyOf(slot)) ?? null;
  if (text === null) return { ok: false, error: 'corrupt' };
  return parseText(text);
}

export function deleteSlot(slot: SaveSlot, storage: Storage | null = defaultStorage()): void {
  storage?.removeItem(keyOf(slot));
}

/** Baca isi file `.json` hasil ekspor; tidak pernah melempar. */
export function parseText(text: string): LoadResult {
  const parsed = parseSave(text);
  return parsed.ok ? { ok: true, state: parsed.state } : { ok: false, error: parsed.error };
}

/** Nama file ekspor, mis. `my-shipyard-nusantara-shipyard-day-120.json`. */
export function exportFileName(state: GameState): string {
  const slug = state.company.name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
  return `my-shipyard-${slug || 'save'}-day-${String(state.day)}.json`;
}

/** Autosave tiap {@link AUTOSAVE_INTERVAL_DAYS} hari game. Mengembalikan fungsi berhenti. */
export function watchAutosave(
  store: GameStore,
  storage: Storage | null = defaultStorage(),
): () => void {
  return store.subscribe((state, prev) => {
    const game = state.game;
    if (!game || !prev.game || state.session !== prev.session) return;
    if (game.day === prev.game.day || game.day % AUTOSAVE_INTERVAL_DAYS !== 0) return;
    writeSlot(AUTOSAVE_SLOT, game, storage);
  });
}
