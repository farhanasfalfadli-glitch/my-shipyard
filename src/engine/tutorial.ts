import { TUTORIAL_FINISHED, TUTORIAL_STEPS } from '../data/tutorial';
import type { GameState } from './types';

/** Tahap tertinggi yang sudah dicapai proyek mana pun (indeks tahap). */
function furthestStage(state: GameState): number {
  return state.projects.reduce(
    (max, p) => Math.max(max, p.status === 'delivered' ? Number.MAX_SAFE_INTEGER : p.stageIndex),
    -1,
  );
}

/** Apakah langkah tutorial ke-`index` sudah terpenuhi oleh state game. */
export function tutorialStepDone(state: GameState, index: number): boolean {
  const step = TUTORIAL_STEPS[index];
  if (!step) return true;
  const stage = furthestStage(state);
  switch (step.id) {
    case 'bid':
      return state.projects.length > 0 || state.tenders.some((t) => t.bid !== null);
    case 'win':
      return state.projects.length > 0;
    case 'materials':
      return state.materialOrders.length > 0 || stage >= 1;
    case 'workforce':
      return state.stats.workersHired > 0 || stage >= 2;
    case 'build':
      return state.stats.facilitiesBuilt > 0 || stage >= 3;
    case 'outfitting':
      return stage >= 4;
    case 'deliver':
      return state.stats.newbuildsDelivered > 0;
  }
}

/** Majukan langkah tutorial selama langkah aktif sudah terpenuhi. */
export function advanceTutorial(draft: GameState): void {
  while (
    draft.tutorialStep >= 0 &&
    draft.tutorialStep < TUTORIAL_FINISHED &&
    tutorialStepDone(draft, draft.tutorialStep)
  ) {
    draft.tutorialStep += 1;
  }
}
