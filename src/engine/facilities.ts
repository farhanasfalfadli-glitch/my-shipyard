import { BERTH_RANK } from '../data/facilities';
import { SHIPS } from '../data/ships';
import { isOperational } from './map';
import type { Facility, GameState, ShipType } from './types';

export function berthRank(facility: Facility): number {
  return BERTH_RANK[facility.kind] ?? 0;
}

export function requiredBerthRank(shipType: ShipType): number {
  return BERTH_RANK[SHIPS[shipType].requiredBerth] ?? 0;
}

/** Slipway/dock milik pemain yang cukup besar untuk kapal ini (termasuk yang sedang dibangun). */
export function ownedCapableBerths(state: GameState, shipType: ShipType): Facility[] {
  const needed = requiredBerthRank(shipType);
  return state.facilities.filter((f) => berthRank(f) >= needed && berthRank(f) > 0);
}

/** Slipway/dock yang cukup besar DAN beroperasi (jadi & tersambung jalan). */
export function capableBerths(state: GameState, shipType: ShipType): Facility[] {
  return ownedCapableBerths(state, shipType).filter(
    (f) => isOperational(state, f) && f.downDays === 0,
  );
}
