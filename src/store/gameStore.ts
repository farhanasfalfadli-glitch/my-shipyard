import { createStore } from 'zustand/vanilla';
import { useStore } from 'zustand';
import type { Speed } from '../data/time';
import {
  applyAction,
  createNewGame,
  importantEventsToday,
  tick,
  type GameState,
  type PlayerAction,
} from '../engine';

export type RunningSpeed = Exclude<Speed, 0>;

export interface GameStoreState {
  game: GameState | null;
  speed: Speed;
  /** Kecepatan terakhir sebelum pause, untuk tombol Spasi. */
  lastSpeed: RunningSpeed;
  newGame: (seed: number, companyName: string) => void;
  quitToTitle: () => void;
  dispatch: (action: PlayerAction) => void;
  setSpeed: (speed: Speed) => void;
  togglePause: () => void;
  /** Majukan satu hari; auto-pause jika ada event penting. */
  step: () => void;
}

export function createGameStore() {
  return createStore<GameStoreState>()((set, get) => ({
    game: null,
    speed: 0,
    lastSpeed: 1,
    newGame: (seed, companyName) => {
      set({ game: createNewGame(seed, companyName), speed: 0, lastSpeed: 1 });
    },
    quitToTitle: () => {
      set({ game: null, speed: 0 });
    },
    dispatch: (action) => {
      const { game } = get();
      if (!game) return;
      const next = applyAction(game, action);
      if (next !== game) set({ game: next });
    },
    setSpeed: (speed) => {
      if (!get().game) return;
      set(speed === 0 ? { speed } : { speed, lastSpeed: speed });
    },
    togglePause: () => {
      const { speed, lastSpeed } = get();
      get().setSpeed(speed === 0 ? lastSpeed : 0);
    },
    step: () => {
      const { game } = get();
      if (!game) return;
      const next = tick(game);
      set(importantEventsToday(next).length > 0 ? { game: next, speed: 0 } : { game: next });
    },
  }));
}

export type GameStore = ReturnType<typeof createGameStore>;

/** Store tunggal aplikasi. */
export const gameStore = createGameStore();

export function useGame<T>(selector: (state: GameStoreState) => T): T {
  return useStore(gameStore, selector);
}
