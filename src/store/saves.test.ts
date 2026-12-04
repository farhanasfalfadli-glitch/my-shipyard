import { describe, expect, it } from 'vitest';
import { AUTOSAVE_INTERVAL_DAYS, SAVE_STORAGE_PREFIX } from '../data/saves';
import { createNewGame } from '../engine';
import { createGameStore } from './gameStore';
import {
  deleteSlot,
  exportFileName,
  listSlots,
  parseText,
  readSlot,
  watchAutosave,
  writeSlot,
} from './saves';

function memoryStorage(): Storage {
  const data = new Map<string, string>();
  return {
    get length() {
      return data.size;
    },
    clear: () => {
      data.clear();
    },
    key: (i) => [...data.keys()][i] ?? null,
    getItem: (k) => data.get(k) ?? null,
    removeItem: (k) => {
      data.delete(k);
    },
    setItem: (k, v) => {
      data.set(k, v);
    },
  };
}

describe('slot save', () => {
  it('tulis → daftar → baca → hapus', () => {
    const storage = memoryStorage();
    const game = createNewGame(5, 'PT Slot');
    expect(listSlots(storage).every((s) => s.status === 'empty')).toBe(true);
    expect(writeSlot('2', game, storage, 1000)).toBe(true);
    const slot2 = listSlots(storage).find((s) => s.slot === '2');
    expect(slot2).toEqual({
      slot: '2',
      status: 'ok',
      meta: { companyName: 'PT Slot', day: 0, cash: game.company.cash, savedAt: 1000 },
    });
    expect(readSlot('2', storage)).toEqual({ ok: true, state: game });
    deleteSlot('2', storage);
    expect(readSlot('2', storage)).toEqual({ ok: false, error: 'corrupt' });
  });

  it('slot rusak dilaporkan tanpa crash', () => {
    const storage = memoryStorage();
    storage.setItem(`${SAVE_STORAGE_PREFIX}1`, '{rusak');
    expect(listSlots(storage)[0]).toEqual({ slot: '1', status: 'error', error: 'corrupt' });
    expect(parseText('bukan json')).toEqual({ ok: false, error: 'corrupt' });
  });

  it('penyimpanan penuh atau tidak ada → gagal dengan aman', () => {
    const full = memoryStorage();
    full.setItem = () => {
      throw new Error('QuotaExceededError');
    };
    const game = createNewGame(1, 'A');
    expect(writeSlot('1', game, full)).toBe(false);
    expect(writeSlot('1', game, null)).toBe(false);
    expect(listSlots(null).every((s) => s.status === 'empty')).toBe(true);
  });

  it('nama file ekspor aman', () => {
    expect(exportFileName(createNewGame(1, 'PT Kapal & Co.'))).toBe(
      'my-shipyard-pt-kapal-co-day-0.json',
    );
  });
});

describe('autosave & muat', () => {
  it(`autosave tiap ${String(AUTOSAVE_INTERVAL_DAYS)} hari`, () => {
    const storage = memoryStorage();
    const store = createGameStore();
    store.getState().newGame(3, 'Auto');
    const stop = watchAutosave(store, storage);
    for (let i = 0; i < AUTOSAVE_INTERVAL_DAYS - 1; i++) store.getState().step();
    expect(readSlot('auto', storage).ok).toBe(false);
    store.getState().step();
    const saved = readSlot('auto', storage);
    expect(saved.ok && saved.state.day).toBe(AUTOSAVE_INTERVAL_DAYS);
    stop();
  });

  it('loadGame mengganti game, pause, dan menaikkan sesi', () => {
    const store = createGameStore();
    store.getState().newGame(1, 'A');
    store.getState().setSpeed(3);
    const session = store.getState().session;
    const other = createNewGame(9, 'B');
    store.getState().loadGame(other);
    expect(store.getState().game).toBe(other);
    expect(store.getState().speed).toBe(0);
    expect(store.getState().session).toBe(session + 1);
  });

  it('game yang sudah bangkrut tidak bisa dijalankan', () => {
    const store = createGameStore();
    const game = createNewGame(1, 'A');
    store.getState().loadGame({ ...game, gameOver: { day: 0, reason: 'bankrupt' } });
    store.getState().setSpeed(1);
    expect(store.getState().speed).toBe(0);
    store.getState().step();
    expect(store.getState().game?.day).toBe(0);
  });
});
