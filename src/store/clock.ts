import { MS_PER_DAY_AT_1X } from '../data/time';
import type { GameStore } from './gameStore';

/**
 * Jam game: memanggil `step()` sesuai kecepatan. Hidup di luar engine (engine tidak tahu waktu nyata).
 * Mengembalikan fungsi untuk menghentikan jam.
 */
export function startClock(store: GameStore): () => void {
  let timer: ReturnType<typeof setInterval> | undefined;

  const restart = (speed: number) => {
    if (timer !== undefined) clearInterval(timer);
    timer = undefined;
    if (speed > 0) {
      timer = setInterval(() => {
        store.getState().step();
      }, MS_PER_DAY_AT_1X / speed);
    }
  };

  restart(store.getState().speed);
  const unsubscribe = store.subscribe((state, prev) => {
    if (state.speed !== prev.speed) restart(state.speed);
  });

  return () => {
    unsubscribe();
    restart(0);
  };
}
