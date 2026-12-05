import { FACILITIES } from '../data/facilities';
import {
  FACILITY_UNLOCK_LEVEL,
  MAX_SHIPYARD_LEVEL,
  XP_CURVE_BASE,
  XP_CURVE_EXPONENT,
  XP_DELIVERY_MIN,
  XP_ON_TIME_BONUS,
  XP_PER_MILLION_CONTRACT,
} from '../data/progression';
import { LOCATIONS } from '../data/locations';
import { SHIP_ORDER, SHIPS } from '../data/ships';
import { addLog } from './log';
import type { FacilityKind, GameState, LocationId, ShipType } from './types';

/** XP total yang dibutuhkan untuk mencapai `level`. */
export function xpForLevel(level: number): number {
  if (level <= 1) return 0;
  return Math.round(XP_CURVE_BASE * (level - 1) ** XP_CURVE_EXPONENT);
}

export function levelForXp(xp: number): number {
  let level = 1;
  while (level < MAX_SHIPYARD_LEVEL && xp >= xpForLevel(level + 1)) level++;
  return level;
}

/** Tambah XP; naik level (bisa beberapa sekaligus) dicatat di log. */
export function addXp(draft: GameState, amount: number): void {
  if (amount <= 0) return;
  draft.progression.xp += Math.round(amount);
  const target = levelForXp(draft.progression.xp);
  while (draft.progression.level < target) {
    draft.progression.level += 1;
    addLog(draft, 'levelUp', { level: draft.progression.level }, true);
  }
}

export function deliveryXp(contractValueUsd: number, onTime: boolean): number {
  const base = (contractValueUsd / 1_000_000) * XP_PER_MILLION_CONTRACT;
  return Math.max(XP_DELIVERY_MIN, Math.round(base * (onTime ? 1 + XP_ON_TIME_BONUS : 1)));
}

export function facilityUnlockLevel(kind: FacilityKind): number {
  return FACILITY_UNLOCK_LEVEL[kind] ?? 1;
}

export function isFacilityUnlocked(state: GameState, kind: FacilityKind): boolean {
  return state.progression.level >= facilityUnlockLevel(kind);
}

/** Apa yang terbuka tepat di level ini (untuk UI). */
export function unlocksAtLevel(level: number): {
  facilities: FacilityKind[];
  ships: ShipType[];
  locations: LocationId[];
} {
  return {
    facilities: (Object.keys(FACILITIES) as FacilityKind[]).filter(
      (k) => facilityUnlockLevel(k) === level,
    ),
    ships: SHIP_ORDER.filter((s) => SHIPS[s].unlockLevel === level),
    locations: (Object.keys(LOCATIONS) as LocationId[]).filter(
      (l) => LOCATIONS[l].unlockLevel === level,
    ),
  };
}
