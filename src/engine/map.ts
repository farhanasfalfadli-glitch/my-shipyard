import { current, isDraft } from 'immer';
import { FACILITIES } from '../data/facilities';
import {
  COVERAGE_EFFICIENCY,
  GATE_Y,
  INITIAL_LAND_BLOCK_ROWS,
  LAND_BLOCK_SIZE,
  MAP_HEIGHT,
  MAP_WIDTH,
  PRODUCTION_BONUS_CAP,
  SEA_COLUMNS,
} from '../data/map';
import type { CoverageType, Facility, FacilityKind, GameState, LocationId, YardMap } from './types';

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export function createYardMap(): YardMap {
  const gate = { x: 0, y: GATE_Y };
  const landWidth = MAP_WIDTH - SEA_COLUMNS;
  const roads: number[] = [];
  for (let x = 0; x < landWidth; x++) roads.push(gate.y * MAP_WIDTH + x);
  const ownedBlocks: number[] = [];
  for (let i = 0; i < INITIAL_LAND_BLOCK_ROWS * blockColumns(MAP_WIDTH); i++) ownedBlocks.push(i);
  return { width: MAP_WIDTH, height: MAP_HEIGHT, landWidth, gate, roads, ownedBlocks };
}

// ---------------------------------------------------------------- lahan (blok 16×16)

export function blockColumns(width: number): number {
  return Math.ceil(width / LAND_BLOCK_SIZE);
}

export function blockCount(map: YardMap): number {
  return blockColumns(map.width) * Math.ceil(map.height / LAND_BLOCK_SIZE);
}

export function blockOfTile(map: YardMap, x: number, y: number): number {
  return (
    Math.floor(y / LAND_BLOCK_SIZE) * blockColumns(map.width) + Math.floor(x / LAND_BLOCK_SIZE)
  );
}

/** Persegi petak satu blok. */
export function blockRect(map: YardMap, block: number): Rect {
  const cols = blockColumns(map.width);
  const x = (block % cols) * LAND_BLOCK_SIZE;
  const y = Math.floor(block / cols) * LAND_BLOCK_SIZE;
  return {
    x,
    y,
    w: Math.min(LAND_BLOCK_SIZE, map.width - x),
    h: Math.min(LAND_BLOCK_SIZE, map.height - y),
  };
}

export function isOwnedTile(map: YardMap, x: number, y: number): boolean {
  return inBounds(map, x, y) && map.ownedBlocks.includes(blockOfTile(map, x, y));
}

/** Blok yang bisa dibeli: belum dimiliki dan bersebelahan (sisi) dengan blok milik. */
export function isBlockPurchasable(map: YardMap, block: number): boolean {
  if (block < 0 || block >= blockCount(map) || map.ownedBlocks.includes(block)) return false;
  const cols = blockColumns(map.width);
  const bx = block % cols;
  const neighbours = [
    block - cols,
    block + cols,
    bx > 0 ? block - 1 : -1,
    bx < cols - 1 ? block + 1 : -1,
  ];
  return neighbours.some((n) => n >= 0 && map.ownedBlocks.includes(n));
}

export function sizeOf(kind: FacilityKind, rotated: boolean): { w: number; h: number } {
  const data = FACILITIES[kind];
  return rotated ? { w: data.height, h: data.width } : { w: data.width, h: data.height };
}

export function footprint(f: Pick<Facility, 'kind' | 'x' | 'y' | 'rotated'>): Rect {
  return { x: f.x, y: f.y, ...sizeOf(f.kind, f.rotated) };
}

export function tileIndex(map: YardMap, x: number, y: number): number {
  return y * map.width + x;
}

export function inBounds(map: YardMap, x: number, y: number): boolean {
  return x >= 0 && y >= 0 && x < map.width && y < map.height;
}

export function isLand(map: YardMap, x: number, y: number): boolean {
  return inBounds(map, x, y) && x < map.landWidth;
}

function rectOwned(map: YardMap, rect: Rect): boolean {
  for (let ty = rect.y; ty < rect.y + rect.h; ty++) {
    for (let tx = rect.x; tx < rect.x + rect.w; tx++) {
      if (!isOwnedTile(map, tx, ty)) return false;
    }
  }
  return true;
}

/** Jarak Chebyshev antar dua persegi (0 = bersentuhan/tumpang tindih). */
export function rectDistance(a: Rect, b: Rect): number {
  const gapX = Math.max(0, b.x - (a.x + a.w - 1), a.x - (b.x + b.w - 1));
  const gapY = Math.max(0, b.y - (a.y + a.h - 1), a.y - (b.y + b.h - 1));
  return Math.max(gapX, gapY);
}

function rectsOverlap(a: Rect, b: Rect): boolean {
  return a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
}

export function mapOf(state: GameState, locationId: LocationId): YardMap {
  const map = state.maps[locationId];
  if (!map) throw new Error(`Lokasi tanpa peta: ${locationId}`);
  return map;
}

export function facilitiesAt(state: GameState, locationId: LocationId): Facility[] {
  return state.facilities.filter((f) => f.locationId === locationId);
}

export function facilityAtTile(
  state: GameState,
  locationId: LocationId,
  x: number,
  y: number,
): Facility | undefined {
  return facilitiesAt(state, locationId).find((f) =>
    rectsOverlap(footprint(f), { x, y, w: 1, h: 1 }),
  );
}

const NEIGHBORS = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
] as const;

// Memo per array jalan beku (state final Immer): array yang sama = jaringan yang sama.
// Draft yang masih bisa diubah tidak di-cache.
const connectedCache = new WeakMap<readonly number[], Set<number>>();

/** Petak jalan yang tersambung ke gerbang (BFS, di-memo per array jalan). */
export function connectedRoads(map: YardMap): Set<number> {
  // Draft Immer yang belum diubah dikembalikan `current` sebagai array dasar yang beku.
  const roadList = isDraft(map.roads) ? current(map.roads) : map.roads;
  const cached = connectedCache.get(roadList);
  if (cached) return cached;
  const result = computeConnectedRoads(map, roadList);
  if (Object.isFrozen(roadList)) connectedCache.set(roadList, result);
  return result;
}

function computeConnectedRoads(map: YardMap, roadList: readonly number[]): Set<number> {
  const roads = new Set(roadList);
  const start = tileIndex(map, map.gate.x, map.gate.y);
  const seen = new Set<number>();
  if (!roads.has(start)) return seen;
  const queue = [start];
  seen.add(start);
  while (queue.length > 0) {
    const current = queue.pop();
    if (current === undefined) break;
    const x = current % map.width;
    const y = Math.floor(current / map.width);
    for (const [dx, dy] of NEIGHBORS) {
      const nx = x + dx;
      const ny = y + dy;
      if (!inBounds(map, nx, ny)) continue;
      const next = tileIndex(map, nx, ny);
      if (roads.has(next) && !seen.has(next)) {
        seen.add(next);
        queue.push(next);
      }
    }
  }
  return seen;
}

/** Petak di sekeliling persegi (tetangga ortogonal, di dalam peta). */
function borderTiles(map: YardMap, r: Rect): number[] {
  const tiles: number[] = [];
  for (let x = r.x; x < r.x + r.w; x++) {
    if (inBounds(map, x, r.y - 1)) tiles.push(tileIndex(map, x, r.y - 1));
    if (inBounds(map, x, r.y + r.h)) tiles.push(tileIndex(map, x, r.y + r.h));
  }
  for (let y = r.y; y < r.y + r.h; y++) {
    if (inBounds(map, r.x - 1, y)) tiles.push(tileIndex(map, r.x - 1, y));
    if (inBounds(map, r.x + r.w, y)) tiles.push(tileIndex(map, r.x + r.w, y));
  }
  return tiles;
}

export function touchesRoad(map: YardMap, rect: Rect, roads: Set<number>): boolean {
  return borderTiles(map, rect).some((t) => roads.has(t));
}

export function isConnected(state: GameState, facility: Facility): boolean {
  const map = mapOf(state, facility.locationId);
  return touchesRoad(map, footprint(facility), connectedRoads(map));
}

/** Gedung sudah jadi dan tersambung jalan. */
export function isOperational(state: GameState, facility: Facility): boolean {
  return facility.constructionDaysLeft === 0 && isConnected(state, facility);
}

/** Gedung penyedia jangkauan yang aktif di lokasi. */
function providers(state: GameState, locationId: LocationId, type: CoverageType): Facility[] {
  return facilitiesAt(state, locationId).filter(
    (f) => FACILITIES[f.kind].provides?.type === type && isOperational(state, f),
  );
}

export function isCovered(
  state: GameState,
  locationId: LocationId,
  rect: Rect,
  type: CoverageType,
): boolean {
  return providers(state, locationId, type).some(
    (p) => rectDistance(footprint(p), rect) <= (FACILITIES[p.kind].provides?.radius ?? 0),
  );
}

/** Petak yang terjangkau suatu utilitas (untuk overlay). */
export function coverageTiles(
  state: GameState,
  locationId: LocationId,
  type: CoverageType,
): Set<number> {
  const map = mapOf(state, locationId);
  const covered = new Set<number>();
  for (const p of providers(state, locationId, type)) {
    const r = footprint(p);
    const radius = FACILITIES[p.kind].provides?.radius ?? 0;
    for (let y = r.y - radius; y < r.y + r.h + radius; y++) {
      for (let x = r.x - radius; x < r.x + r.w + radius; x++) {
        if (inBounds(map, x, y)) covered.add(tileIndex(map, x, y));
      }
    }
  }
  return covered;
}

/** Kebutuhan utilitas yang belum terpenuhi. */
export function missingCoverage(state: GameState, facility: Facility): CoverageType[] {
  return FACILITIES[facility.kind].needs.filter(
    (type) => !isCovered(state, facility.locationId, footprint(facility), type),
  );
}

/** Efisiensi kerja gedung 0–1: 0 jika belum beroperasi. */
export function facilityEfficiency(state: GameState, facility: Facility): number {
  if (!isOperational(state, facility)) return 0;
  const needs = FACILITIES[facility.kind].needs.length;
  if (needs === 0) return 1;
  const missing = missingCoverage(state, facility).length;
  if (missing === 0) return COVERAGE_EFFICIENCY.all;
  return missing === needs ? COVERAGE_EFFICIENCY.none : COVERAGE_EFFICIENCY.partial;
}

/**
 * Pengali produksi galangan: rata-rata efisiensi slipway/dock aktif × (1 + bonus crane/bengkel, maks. 25%).
 */
export function yardProductionMultiplier(
  state: GameState,
  locationId: LocationId | undefined = state.locations[0],
): number {
  const here = state.facilities.filter((f) => f.locationId === locationId);
  const berths = here.filter((f) => FACILITIES[f.kind].waterfront && isOperational(state, f));
  const base =
    berths.length === 0
      ? 1
      : berths.reduce((sum, f) => sum + facilityEfficiency(state, f), 0) / berths.length;
  const bonus = here.reduce(
    (sum, f) => sum + FACILITIES[f.kind].productionBonus * facilityEfficiency(state, f),
    0,
  );
  return base * (1 + Math.min(PRODUCTION_BONUS_CAP, bonus));
}

export type PlacementError = 'bounds' | 'land' | 'water' | 'overlap' | 'shore' | 'road' | 'unique';

/** Alasan gedung tidak bisa ditempatkan di posisi ini, atau `null` jika boleh. */
export function placementError(
  state: GameState,
  locationId: LocationId,
  kind: FacilityKind,
  x: number,
  y: number,
  rotated: boolean,
  ignoreId: string | null = null,
): PlacementError | null {
  const map = mapOf(state, locationId);
  const data = FACILITIES[kind];
  const rect: Rect = { x, y, ...sizeOf(kind, rotated) };
  if (!inBounds(map, rect.x, rect.y) || !inBounds(map, rect.x + rect.w - 1, rect.y + rect.h - 1)) {
    return 'bounds';
  }
  if (!rectOwned(map, rect)) return 'land';
  if (rect.x + rect.w > map.landWidth) return 'water';
  const others = facilitiesAt(state, locationId).filter((f) => f.id !== ignoreId);
  if (data.unique && others.some((f) => f.kind === kind)) return 'unique';
  if (others.some((f) => rectsOverlap(footprint(f), rect))) return 'overlap';
  const roads = new Set(map.roads);
  for (let ty = rect.y; ty < rect.y + rect.h; ty++) {
    for (let tx = rect.x; tx < rect.x + rect.w; tx++) {
      if (roads.has(tileIndex(map, tx, ty))) return 'overlap';
    }
  }
  if (data.waterfront && rect.x + rect.w !== map.landWidth) return 'shore';
  if (!touchesRoad(map, rect, connectedRoads(map))) return 'road';
  return null;
}

export type RoadError = 'bounds' | 'land' | 'water' | 'occupied' | 'disconnected';

/** Validasi rangkaian petak jalan berurutan (tiap petak harus menyambung ke jaringan). */
export function roadError(
  state: GameState,
  locationId: LocationId,
  tiles: readonly { x: number; y: number }[],
): RoadError | null {
  const map = mapOf(state, locationId);
  const network = connectedRoads(map);
  const all = new Set(map.roads);
  for (const { x, y } of tiles) {
    if (!inBounds(map, x, y)) return 'bounds';
    if (!isOwnedTile(map, x, y)) return 'land';
    if (!isLand(map, x, y)) return 'water';
    const index = tileIndex(map, x, y);
    if (all.has(index) || facilityAtTile(state, locationId, x, y)) return 'occupied';
    const adjacent = NEIGHBORS.some(
      ([dx, dy]) => network.has(tileIndex(map, x + dx, y + dy)) && inBounds(map, x + dx, y + dy),
    );
    if (!adjacent) return 'disconnected';
    network.add(index);
    all.add(index);
  }
  return null;
}
