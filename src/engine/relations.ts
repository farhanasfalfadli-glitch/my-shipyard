import { OWNER_RELATION_START } from '../data/tenders';
import type { GameState } from './types';

export function ownerRelation(state: GameState, ownerId: string): number {
  return state.ownerRelations[ownerId] ?? OWNER_RELATION_START;
}
