import { BERTH_RANK } from '../data/facilities';
import { SHIPS } from '../data/ships';
import type { Facility, GameState, ShipType } from './types';

export function berthRank(facility: Facility): number {
  return BERTH_RANK[facility.kind] ?? 0;
}

export function requiredBerthRank(shipType: ShipType): number {
  return BERTH_RANK[SHIPS[shipType].requiredBerth] ?? 0;
}

/** Slipway/dock milik pemain yang cukup besar untuk kapal ini. */
export function capableBerths(state: GameState, shipType: ShipType): Facility[] {
  const needed = requiredBerthRank(shipType);
  return state.facilities.filter((f) => berthRank(f) >= needed && berthRank(f) > 0);
}
