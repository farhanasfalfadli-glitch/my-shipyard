import { RESEARCH, type ResearchData, type ResearchEffect } from '../data/research';
import type { GameState, StageId } from './types';

export function researchById(id: string): ResearchData | undefined {
  return RESEARCH.find((r) => r.id === id);
}

function doneEffects(state: GameState): ResearchEffect[] {
  return state.research.done.flatMap((id) => {
    const r = researchById(id);
    return r ? [r.effect] : [];
  });
}

type NumericKey = Exclude<keyof ResearchEffect, 'stageSpeed' | 'unlockShip'>;

/** Jumlah tambahan relatif dari semua riset selesai untuk satu kunci. */
export function researchBonus(state: GameState, key: NumericKey): number {
  return doneEffects(state).reduce((sum, e) => sum + (e[key] ?? 0), 0);
}

export function researchStageBonus(state: GameState, stage: StageId): number {
  return doneEffects(state).reduce((sum, e) => sum + (e.stageSpeed?.[stage] ?? 0), 0);
}
