import type { GameEvent, LogKind } from '../engine';
import type { GameStore } from './gameStore';

/** Event non-penting yang tetap layak dimunculkan sebagai toast. */
const ALSO_TOAST: ReadonlySet<LogKind> = new Set(['constructionDone', 'stageCompleted']);

/** Kirim event baru dari log game ke `onEvents` (dipakai untuk toast). */
export function watchNotifications(
  store: GameStore,
  onEvents: (events: GameEvent[]) => void,
): () => void {
  return store.subscribe((state, prev) => {
    if (!state.game || !prev.game || state.game === prev.game) return;
    if (state.game.day < prev.game.day) return;
    const seen = new Set(prev.game.log);
    const fresh = state.game.log.filter(
      (e) => !seen.has(e) && (e.important || ALSO_TOAST.has(e.kind)),
    );
    if (fresh.length > 0) onEvents(fresh);
  });
}
