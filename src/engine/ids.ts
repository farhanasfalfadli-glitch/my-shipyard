import type { GameState } from './types';

/** Id unik deterministik, mis. `t12` untuk tender. Memutasi draft. */
export function newId(draft: GameState, prefix: string): string {
  const id = `${prefix}${String(draft.nextId)}`;
  draft.nextId += 1;
  return id;
}
