import { produce } from 'immer';
import { RESEARCH, type ResearchData } from '../data/research';
import { departmentValue } from './departments';
import { postTransaction } from './finance';
import { addLog } from './log';
import { researchById } from './researchEffects';
import type { GameState, ShipType } from './types';

/** Riset yang wajib selesai sebelum kapal ini boleh ditawar (mis. LNG containment). */
export function shipResearchRequirement(shipType: ShipType): ResearchData | undefined {
  return RESEARCH.find((r) => r.effect.unlockShip === shipType);
}

export function isShipResearched(state: GameState, shipType: ShipType): boolean {
  const req = shipResearchRequirement(shipType);
  return !req || state.research.done.includes(req.id);
}

export type ResearchBlocker = 'unknown' | 'done' | 'busy' | 'requires' | 'cash';

export function researchBlocker(state: GameState, id: string): ResearchBlocker | null {
  const r = researchById(id);
  if (!r) return 'unknown';
  if (state.research.done.includes(r.id)) return 'done';
  if (state.research.active) return 'busy';
  if (!r.requires.every((req) => state.research.done.includes(req))) return 'requires';
  if (r.costUsd > state.company.cash) return 'cash';
  return null;
}

/** Kecepatan riset harian (hari riset per hari) dari departemen R&D. */
export function researchSpeed(state: GameState): number {
  return departmentValue(state, 'rnd');
}

export function startResearch(state: GameState, id: string): GameState {
  const r = researchById(id);
  if (!r || researchBlocker(state, id) !== null) return state;
  return produce(state, (draft) => {
    draft.research.active = { id: r.id, daysLeft: r.days };
    postTransaction(draft, 'research', -r.costUsd);
    addLog(draft, 'researchStarted', { research: r.id, costUsd: r.costUsd });
  });
}

export function advanceResearch(draft: GameState): void {
  const active = draft.research.active;
  if (!active) return;
  active.daysLeft = Math.max(0, active.daysLeft - researchSpeed(draft));
  if (active.daysLeft > 0) return;
  draft.research.done.push(active.id);
  draft.research.active = null;
  addLog(draft, 'researchDone', { research: active.id }, true);
}
