import { produce } from 'immer';
import { FACILITIES } from '../data/facilities';
import {
  INITIAL_LAND_BLOCK_ROWS,
  LAND_BLOCK_BASE_COST_USD,
  LAND_COST_GROWTH,
  LAND_UNLOCK_LEVEL,
  MAX_FACILITY_LEVEL,
  ROAD_COST_USD,
  SELL_REFUND_FRACTION,
  UPGRADE_COST_GROWTH,
  UPGRADE_DAYS_FACTOR,
} from '../data/map';
import { postTransaction } from './finance';
import { newId } from './ids';
import { addLog } from './log';
import { headquartersLevel } from './departments';
import {
  blockColumns,
  isBlockPurchasable,
  mapOf,
  placementError,
  roadError,
  tileIndex,
} from './map';
import { isFacilityUnlocked } from './progression';
import type { Facility, FacilityKind, GameState, LocationId, YardMap } from './types';

/** Lokasi tujuan aksi: lokasi yang diminta bila dimiliki, selain itu kantor pusat. */
export function targetLocation(state: GameState, locationId?: LocationId): LocationId | null {
  const id = locationId ?? state.locations[0];
  return id !== undefined && state.locations.includes(id) ? id : null;
}

export function buildCost(kind: FacilityKind): number {
  return FACILITIES[kind].buildCostUsd;
}

/** Biaya naik dari level sekarang ke level berikutnya. */
export function upgradeCost(facility: Facility): number {
  return FACILITIES[facility.kind].buildCostUsd * UPGRADE_COST_GROWTH ** facility.level;
}

export function upgradeDays(facility: Facility): number {
  return Math.ceil(FACILITIES[facility.kind].buildDays * UPGRADE_DAYS_FACTOR);
}

export function sellRefund(facility: Facility): number {
  return Math.round(facility.investedUsd * SELL_REFUND_FRACTION);
}

/** Slipway/dock yang sedang dipakai proyek tidak boleh dipindah/dijual/di-upgrade. */
export function isInUse(state: GameState, facilityId: string): boolean {
  return state.projects.some((p) => p.status === 'active' && p.berthId === facilityId);
}

export type FacilityActionBlocker =
  'inUse' | 'constructing' | 'maxLevel' | 'hqLevel' | 'cash' | 'required';

export function upgradeBlocker(state: GameState, f: Facility): FacilityActionBlocker | null {
  if (f.constructionDaysLeft > 0) return 'constructing';
  if (f.level >= MAX_FACILITY_LEVEL) return 'maxLevel';
  // Level gedung lain dibatasi level kantor pusat (brief §3.2).
  if (f.kind !== 'headOffice' && f.level >= headquartersLevel(state)) return 'hqLevel';
  if (isInUse(state, f.id)) return 'inUse';
  if (upgradeCost(f) > state.company.cash) return 'cash';
  return null;
}

export function sellBlocker(state: GameState, f: Facility): FacilityActionBlocker | null {
  if (FACILITIES[f.kind].unique) return 'required';
  if (isInUse(state, f.id)) return 'inUse';
  return null;
}

export function moveBlocker(state: GameState, f: Facility): FacilityActionBlocker | null {
  if (f.constructionDaysLeft > 0) return 'constructing';
  if (isInUse(state, f.id)) return 'inUse';
  return null;
}

export type BuildBlocker = 'locked' | 'cash';

/** Gedung belum terbuka oleh level galangan, atau kas kurang. */
export function buildBlocker(state: GameState, kind: FacilityKind): BuildBlocker | null {
  if (!isFacilityUnlocked(state, kind)) return 'locked';
  if (buildCost(kind) > state.company.cash) return 'cash';
  return null;
}

export function build(
  state: GameState,
  kind: FacilityKind,
  x: number,
  y: number,
  rotated: boolean,
  locationId?: LocationId,
): GameState {
  const location = targetLocation(state, locationId);
  if (location === null || buildBlocker(state, kind) !== null) return state;
  const cost = buildCost(kind);
  if (placementError(state, location, kind, x, y, rotated) !== null) return state;
  return produce(state, (draft) => {
    draft.stats.facilitiesBuilt += 1;
    draft.facilities.push({
      id: newId(draft, 'f'),
      kind,
      locationId: location,
      level: 1,
      x,
      y,
      rotated,
      constructionDaysLeft: FACILITIES[kind].buildDays,
      investedUsd: cost,
      downDays: 0,
    });
    postTransaction(draft, 'construction', -cost);
  });
}

export function buildRoad(
  state: GameState,
  tiles: readonly { x: number; y: number }[],
  locationId?: LocationId,
): GameState {
  const location = targetLocation(state, locationId);
  if (location === null) return state;
  const cost = ROAD_COST_USD * tiles.length;
  if (tiles.length === 0 || cost > state.company.cash) return state;
  if (roadError(state, location, tiles) !== null) return state;
  return produce(state, (draft) => {
    const map = mapOf(draft, location);
    for (const { x, y } of tiles) map.roads.push(tileIndex(map, x, y));
    map.roads.sort((a, b) => a - b);
    postTransaction(draft, 'construction', -cost);
  });
}

export function removeRoad(
  state: GameState,
  x: number,
  y: number,
  locationId?: LocationId,
): GameState {
  const location = targetLocation(state, locationId);
  if (location === null) return state;
  const map = mapOf(state, location);
  const index = tileIndex(map, x, y);
  if (!map.roads.includes(index)) return state;
  if (x === map.gate.x && y === map.gate.y) return state;
  return produce(state, (draft) => {
    const m = mapOf(draft, location);
    m.roads = m.roads.filter((r) => r !== index);
  });
}

export function moveFacility(
  state: GameState,
  facilityId: string,
  x: number,
  y: number,
  rotated: boolean,
): GameState {
  const f = state.facilities.find((x2) => x2.id === facilityId);
  if (!f || moveBlocker(state, f) !== null) return state;
  if (f.x === x && f.y === y && f.rotated === rotated) return state;
  if (placementError(state, f.locationId, f.kind, x, y, rotated, f.id) !== null) return state;
  return produce(state, (draft) => {
    const target = draft.facilities.find((x2) => x2.id === facilityId);
    if (!target) return;
    target.x = x;
    target.y = y;
    target.rotated = rotated;
  });
}

export function sellFacility(state: GameState, facilityId: string): GameState {
  const f = state.facilities.find((x) => x.id === facilityId);
  if (!f || sellBlocker(state, f) !== null) return state;
  return produce(state, (draft) => {
    draft.facilities = draft.facilities.filter((x) => x.id !== facilityId);
    const refund = sellRefund(f);
    postTransaction(draft, 'sale', refund);
    addLog(draft, 'facilitySold', { facility: f.kind, refundUsd: refund });
  });
}

export function upgradeFacility(state: GameState, facilityId: string): GameState {
  const f = state.facilities.find((x) => x.id === facilityId);
  if (!f || upgradeBlocker(state, f) !== null) return state;
  return produce(state, (draft) => {
    const target = draft.facilities.find((x) => x.id === facilityId);
    if (!target) return;
    const cost = upgradeCost(target);
    target.level += 1;
    target.investedUsd += cost;
    target.constructionDaysLeft = upgradeDays(target);
    postTransaction(draft, 'construction', -cost);
  });
}

/** Satu hari konstruksi untuk semua gedung yang sedang dibangun/di-upgrade. */
export function advanceConstruction(draft: GameState): void {
  for (const f of draft.facilities) {
    if (f.constructionDaysLeft <= 0) continue;
    f.constructionDaysLeft -= 1;
    if (f.constructionDaysLeft === 0) {
      addLog(draft, 'constructionDone', { facility: f.kind, level: f.level });
    }
  }
}

// ---------------------------------------------------------------- lahan

/** Harga blok berikutnya: naik ×1,5 tiap blok yang sudah dibeli di lokasi ini. */
export function landCost(map: YardMap): number {
  const bought = map.ownedBlocks.length - INITIAL_LAND_BLOCK_ROWS * blockColumns(map.width);
  return Math.round(LAND_BLOCK_BASE_COST_USD * LAND_COST_GROWTH ** Math.max(0, bought));
}

export type LandBlocker = 'level' | 'notAdjacent' | 'cash';

export function landBlocker(
  state: GameState,
  locationId: LocationId,
  block: number,
): LandBlocker | null {
  const map = mapOf(state, locationId);
  if (state.progression.level < LAND_UNLOCK_LEVEL) return 'level';
  if (!isBlockPurchasable(map, block)) return 'notAdjacent';
  if (landCost(map) > state.company.cash) return 'cash';
  return null;
}

export function buyLand(state: GameState, block: number, locationId?: LocationId): GameState {
  const location = targetLocation(state, locationId);
  if (location === null || landBlocker(state, location, block) !== null) return state;
  return produce(state, (draft) => {
    const map = mapOf(draft, location);
    const cost = landCost(map);
    map.ownedBlocks.push(block);
    map.ownedBlocks.sort((a, b) => a - b);
    postTransaction(draft, 'construction', -cost);
    addLog(draft, 'landBought', { costUsd: cost });
  });
}
