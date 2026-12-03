import { LOG_MAX_ENTRIES } from './constants';
import type { GameEvent, GameState, LogKind } from './types';

export function addLog(
  draft: GameState,
  kind: LogKind,
  params: GameEvent['params'] = {},
  important = false,
): void {
  draft.log.push({ day: draft.day, kind, important, params });
  if (draft.log.length > LOG_MAX_ENTRIES) {
    draft.log.splice(0, draft.log.length - LOG_MAX_ENTRIES);
  }
}

/** Event penting yang terjadi tepat pada hari state sekarang. */
export function importantEventsToday(state: GameState): GameEvent[] {
  return state.log.filter((e) => e.day === state.day && e.important);
}
