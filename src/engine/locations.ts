import { produce } from 'immer';
import { FACILITIES } from '../data/facilities';
import {
  LOCATION_ORDER,
  LOCATIONS,
  NEW_LOCATION_WORKERS,
  WEATHER_RISK_REFERENCE,
} from '../data/locations';
import { PRODUCTION_ROLES } from '../data/contracts';
import { DEFAULT_MORALE, ROLES } from '../data/roles';
import { postTransaction } from './finance';
import { newId } from './ids';
import { addLog } from './log';
import { createYardMap } from './map';
import type { FacilityKind, GameState, LocationId, Region } from './types';

/** Fasilitas awal galangan baru: gudang + listrik + udara (gratis, langsung jadi). */
const NEW_LOCATION_FACILITIES: readonly { kind: FacilityKind; x: number; y: number }[] = [
  { kind: 'warehouse', x: 24, y: 12 },
  { kind: 'substation', x: 30, y: 17 },
  { kind: 'compressor', x: 32, y: 17 },
];

export type LocationBlocker = 'owned' | 'level' | 'cash';

export function locationBlocker(state: GameState, id: LocationId): LocationBlocker | null {
  if (state.locations.includes(id)) return 'owned';
  if (state.progression.level < LOCATIONS[id].unlockLevel) return 'level';
  if (LOCATIONS[id].openCostUsd > state.company.cash) return 'cash';
  return null;
}

/** Buka galangan di lokasi baru (brief §3.8): peta sendiri, pekerja produksi awal, akses pasar regional. */
export function openLocation(state: GameState, id: LocationId): GameState {
  if (!LOCATION_ORDER.includes(id) || locationBlocker(state, id) !== null) return state;
  return produce(state, (draft) => {
    draft.locations.push(id);
    draft.maps[id] = createYardMap();
    for (const f of NEW_LOCATION_FACILITIES) {
      draft.facilities.push({
        id: newId(draft, 'f'),
        kind: f.kind,
        locationId: id,
        level: 1,
        x: f.x,
        y: f.y,
        rotated: false,
        constructionDaysLeft: 0,
        investedUsd: FACILITIES[f.kind].buildCostUsd,
        downDays: 0,
      });
    }
    for (const role of PRODUCTION_ROLES) {
      draft.workforce.push({
        locationId: id,
        role,
        count: NEW_LOCATION_WORKERS,
        skill: ROLES[role].defaultSkill,
        morale: DEFAULT_MORALE,
        training: 0,
      });
    }
    postTransaction(draft, 'expansion', -LOCATIONS[id].openCostUsd);
    addLog(draft, 'locationOpened', { location: id, costUsd: LOCATIONS[id].openCostUsd }, true);
  });
}

export function hasPresenceIn(state: GameState, region: Region): boolean {
  return state.locations.some((l) => LOCATIONS[l].region === region);
}

/** Pengali peluang event cuaca: risiko lokasi paling rawan ÷ risiko acuan Batam. */
export function weatherFactor(state: GameState): number {
  const worst = Math.max(...state.locations.map((l) => LOCATIONS[l].weatherRisk));
  return worst / WEATHER_RISK_REFERENCE;
}

/** Tarif pajak penghasilan = tarif lokasi kantor pusat. */
export function taxRate(state: GameState): number {
  const hq = state.locations[0];
  return hq ? LOCATIONS[hq].taxRate : 0;
}
