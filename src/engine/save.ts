import { INITIAL_LAND_BLOCK_ROWS, LAND_BLOCK_SIZE, MAP_HEIGHT } from '../data/map';
import { STATE_VERSION } from './constants';
import type { GameState } from './types';

/** Format file save (localStorage & ekspor .json). */
export const SAVE_FORMAT = 'my-shipyard-save';

export interface SaveMeta {
  companyName: string;
  day: number;
  cash: number;
  /** Waktu nyata saat disimpan (ms), diisi store. */
  savedAt: number;
}

export interface SaveFile {
  format: typeof SAVE_FORMAT;
  version: number;
  meta: SaveMeta;
  state: GameState;
}

export type SaveError = 'corrupt' | 'version';
export type ParseResult =
  { ok: true; state: GameState; meta: SaveMeta } | { ok: false; error: SaveError };

export function serializeGame(state: GameState, savedAt: number): string {
  const file: SaveFile = {
    format: SAVE_FORMAT,
    version: state.version,
    meta: { companyName: state.company.name, day: state.day, cash: state.company.cash, savedAt },
    state,
  };
  return JSON.stringify(file);
}

type Json = Record<string, unknown>;

function isObject(value: unknown): value is Json {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

const isNum = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);

/** Langkah migrasi: kunci = versi asal, hasil = objek versi berikutnya. */
const MIGRATIONS: Record<number, (s: Json) => Json> = {
  // v1 (M1–M3) → v2 (M4): departemen, kepala, pinjaman, hedging, event, moral, kecelakaan, bangkrut.
  2: migrateV2,
  1: (s) => ({
    ...s,
    version: 2,
    facilities: (Array.isArray(s.facilities) ? s.facilities : []).map((f: unknown) =>
      isObject(f) ? { downDays: 0, ...f } : f,
    ),
    workforce: (Array.isArray(s.workforce) ? s.workforce : []).map((g: unknown) =>
      isObject(g) ? { training: 0, ...g } : g,
    ),
    policy: { overtime: false, focus: 'balanced' },
    heads: {},
    headCandidates: [],
    loans: [],
    hedges: [],
    pendingEvent: null,
    eventCooldowns: {},
    modifiers: [],
    strikeDaysLeft: 0,
    lastAccidentDay: null,
    negativeCashDays: 0,
    gameOver: null,
  }),
};

const asArray = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);

/** v2 (M4) → v3 (M5): level/misi/pencapaian/karier, proyek per lokasi, lahan per blok. */
function migrateV2(s: Json): Json {
  const hq = asArray(s.locations)[0];
  const projects = asArray(s.projects);
  const delivered = projects.filter((p) => isObject(p) && p.status === 'delivered') as Json[];
  const shipsDelivered: Record<string, number> = {};
  for (const p of delivered) {
    if (p.kind === 'newbuild' && typeof p.shipType === 'string')
      shipsDelivered[p.shipType] = (shipsDelivered[p.shipType] ?? 0) + 1;
  }
  const maps: Json = {};
  if (isObject(s.maps)) {
    for (const [id, m] of Object.entries(s.maps)) {
      if (!isObject(m) || !isNum(m.width)) continue;
      const cols = Math.ceil(m.width / LAND_BLOCK_SIZE);
      maps[id] = {
        ...m,
        height: MAP_HEIGHT,
        ownedBlocks: Array.from({ length: INITIAL_LAND_BLOCK_ROWS * cols }, (_, i) => i),
      };
    }
  }
  return {
    ...s,
    version: 3,
    maps,
    projects: projects.map((p) => (isObject(p) ? { locationId: hq, ...p } : p)),
    mode: 'career',
    stats: {
      newbuildsDelivered: delivered.filter((p) => p.kind === 'newbuild').length,
      repairsDelivered: delivered.filter((p) => p.kind === 'repair').length,
      onTimeDeliveries: delivered.filter(
        (p) => isNum(p.deliveredDay) && isNum(p.deadlineDay) && p.deliveredDay <= p.deadlineDay,
      ).length,
      tendersWon: projects.length,
      workersHired: 0,
      facilitiesBuilt: 0,
      accidents: 0,
      revenueUsd: projects.reduce<number>(
        (sum, p) => sum + (isObject(p) && isNum(p.paidUsd) ? p.paidUsd : 0),
        0,
      ),
      shipsDelivered,
    },
    missions: [],
    achievements: [],
    careerDone: [],
    victoryDay: null,
    // Game lama tidak perlu tutorial.
    tutorialStep: -1,
  };
}

/** Naikkan objek state versi lama ke versi sekarang. Melempar 'version' bila tidak dikenal. */
export function migrate(raw: Json): Json {
  let state = raw;
  let version = state.version;
  if (!isNum(version) || version < 1 || version > STATE_VERSION) throw new Error('version');
  while (version < STATE_VERSION) {
    const step = MIGRATIONS[version];
    if (!step) throw new Error('version');
    state = step(state);
    version = state.version;
    if (!isNum(version)) throw new Error('version');
  }
  return state;
}

const ARRAY_FIELDS = [
  'locations',
  'facilities',
  'workforce',
  'materialOrders',
  'tenders',
  'projects',
  'competitors',
  'ledger',
  'log',
  'headCandidates',
  'loans',
  'hedges',
  'modifiers',
  'missions',
  'achievements',
  'careerDone',
] as const;
const OBJECT_FIELDS = [
  'rng',
  'company',
  'inventory',
  'market',
  'maps',
  'research',
  'ownerRelations',
  'progression',
  'flags',
  'policy',
  'heads',
  'eventCooldowns',
  'stats',
] as const;
const NUMBER_FIELDS = [
  'version',
  'seed',
  'day',
  'nextId',
  'strikeDaysLeft',
  'negativeCashDays',
  'tutorialStep',
] as const;

/** Pemeriksaan bentuk: cukup untuk menolak file rusak/asing tanpa membuat game crash. */
function isGameState(s: Json): s is Json & GameState {
  if (!ARRAY_FIELDS.every((k) => Array.isArray(s[k]))) return false;
  if (!OBJECT_FIELDS.every((k) => isObject(s[k]))) return false;
  if (!NUMBER_FIELDS.every((k) => isNum(s[k]))) return false;
  const company = s.company;
  if (!isObject(company) || typeof company.name !== 'string' || !isNum(company.cash)) return false;
  if (!isObject(company.reputation)) return false;
  const rng = s.rng;
  if (!isObject(rng) || !isNum(rng.s)) return false;
  return (s.locations as unknown[]).length > 0;
}

/** Baca teks save. Tidak pernah melempar: file rusak/versi asing → `{ ok: false }`. */
export function parseSave(text: string): ParseResult {
  let file: unknown;
  try {
    file = JSON.parse(text);
  } catch {
    return { ok: false, error: 'corrupt' };
  }
  if (!isObject(file) || file.format !== SAVE_FORMAT || !isObject(file.state)) {
    return { ok: false, error: 'corrupt' };
  }
  let state: Json;
  try {
    state = migrate(file.state);
  } catch {
    return { ok: false, error: 'version' };
  }
  if (!isGameState(state)) return { ok: false, error: 'corrupt' };
  const meta = isObject(file.meta) ? file.meta : {};
  return {
    ok: true,
    state,
    meta: {
      companyName: state.company.name,
      day: state.day,
      cash: state.company.cash,
      savedAt: isNum(meta.savedAt) ? meta.savedAt : 0,
    },
  };
}
