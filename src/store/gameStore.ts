import { createStore } from 'zustand/vanilla';
import { useStore } from 'zustand';
import type { Speed } from '../data/time';
import {
  applyAction,
  createNewGame,
  importantEventsToday,
  tick,
  type GameMode,
  type GameState,
  type PlayerAction,
} from '../engine';

export type RunningSpeed = Exclude<Speed, 0>;

export interface GameStoreState {
  game: GameState | null;
  speed: Speed;
  /** Kecepatan terakhir sebelum pause, untuk tombol Spasi. */
  lastSpeed: RunningSpeed;
  /** Naik tiap game baru/dimuat; pengamat (toast, autosave) mengabaikan pergantian sesi. */
  session: number;
  newGame: (seed: number, companyName: string, mode?: GameMode) => void;
  /** Ganti game dengan state hasil muat; selalu mulai dalam keadaan pause. */
  loadGame: (state: GameState) => void;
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
    session: 0,
    newGame: (seed, companyName, mode = 'career') => {
      set((s) => ({
        game: createNewGame(seed, companyName, mode),
        speed: 0,
        lastSpeed: 1,
        session: s.session + 1,
      }));
    },
    loadGame: (state) => {
      set((s) => ({ game: state, speed: 0, session: s.session + 1 }));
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
      const { game } = get();
      if (!game || (speed !== 0 && game.gameOver)) return;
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
      if (next === game) {
        set({ speed: 0 });
        return;
      }
      const won = game.victoryDay === null && next.victoryDay !== null;
      const pause = won || importantEventsToday(next).length > 0;
      set(pause ? { game: next, speed: 0 } : { game: next });
    },
  }));
}

export type GameStore = ReturnType<typeof createGameStore>;

/** Store tunggal aplikasi. */
export const gameStore = createGameStore();

export function useGame<T>(selector: (state: GameStoreState) => T): T {
  return useStore(gameStore, selector);
}
