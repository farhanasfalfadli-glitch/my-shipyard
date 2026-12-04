import { produce } from 'immer';
import {
  HEAD_CANDIDATES,
  HEAD_FIRST_NAMES,
  HEAD_LAST_NAMES,
  HEAD_SALARY_MAX_USD,
  HEAD_SALARY_MIN_USD,
  TRAIT_ORDER,
} from '../data/heads';
import { departmentLevel } from './departments';
import { newId } from './ids';
import { addLog } from './log';
import { nextInt, pickWeighted } from './rng';
import type { DepartmentId, GameState } from './types';

function pick<T>(draft: GameState, list: readonly T[]): T {
  return pickWeighted(draft.rng, list, () => 1);
}

/** Kandidat baru (dipanggil saat game baru & tiap awal bulan). */
export function refreshHeadCandidates(draft: GameState): void {
  draft.headCandidates = [];
  for (let i = 0; i < HEAD_CANDIDATES; i++) {
    draft.headCandidates.push({
      id: newId(draft, 'h'),
      name: `${pick(draft, HEAD_FIRST_NAMES)} ${pick(draft, HEAD_LAST_NAMES)}`,
      trait: pick(draft, TRAIT_ORDER),
      salaryUsd: nextInt(draft.rng, HEAD_SALARY_MIN_USD, HEAD_SALARY_MAX_USD),
    });
  }
}

export function headSalaries(state: GameState): number {
  return Object.values(state.heads).reduce((sum, h) => sum + h.salaryUsd, 0);
}

export type HeadBlocker = 'noBuilding' | 'unknownCandidate';

export function hireHeadBlocker(
  state: GameState,
  candidateId: string,
  departmentId: DepartmentId,
): HeadBlocker | null {
  if (!state.headCandidates.some((c) => c.id === candidateId)) return 'unknownCandidate';
  if (departmentLevel(state, departmentId) === 0) return 'noBuilding';
  return null;
}

/** Rekrut kandidat sebagai kepala departemen; kepala lama (jika ada) diganti. */
export function hireHead(
  state: GameState,
  candidateId: string,
  departmentId: DepartmentId,
): GameState {
  if (hireHeadBlocker(state, candidateId, departmentId) !== null) return state;
  return produce(state, (draft) => {
    const candidate = draft.headCandidates.find((c) => c.id === candidateId);
    if (!candidate) return;
    draft.headCandidates = draft.headCandidates.filter((c) => c.id !== candidateId);
    draft.heads[departmentId] = candidate;
    addLog(draft, 'headHired', { name: candidate.name, department: departmentId });
  });
}

export function fireHead(state: GameState, departmentId: DepartmentId): GameState {
  const head = state.heads[departmentId];
  if (!head) return state;
  return produce(state, (draft) => {
    draft.heads = Object.fromEntries(
      Object.entries(draft.heads).filter(([id]) => id !== departmentId),
    );
    addLog(draft, 'headLeft', { name: head.name, department: departmentId });
  });
}
