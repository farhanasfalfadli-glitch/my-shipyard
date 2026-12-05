import type { GameState, LocationId } from '../engine';
import { useUi } from '../store/uiStore';

/** Lokasi aktif: pilihan UI bila masih dimiliki, selain itu kantor pusat. */
export function useActiveLocation(game: GameState | null): LocationId {
  const chosen = useUi((s) => s.location);
  const hq = game?.locations[0] ?? 'batam';
  return chosen !== null && game?.locations.includes(chosen) ? chosen : hq;
}
