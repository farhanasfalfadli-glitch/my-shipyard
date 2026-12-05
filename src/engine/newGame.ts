import {
  COMPANY_NAME_MAX_LENGTH,
  DEFAULT_COMPANY_NAME,
  STARTING_CASH_USD,
  STARTING_INVENTORY,
  STARTING_LOCATION,
  STARTING_REPUTATION,
  STARTING_SHIPYARD_LEVEL,
} from '../data/economy';
import { FACILITIES, STARTING_FACILITIES } from '../data/facilities';
import { STEEL_BASE_PRICE_USD } from '../data/market';
import { DEFAULT_MORALE, ROLE_ORDER, ROLES, STARTING_WORKFORCE } from '../data/roles';
import { COMPETITORS } from '../data/competitors';
import { SANDBOX_STARTING_CASH_USD } from '../data/goals';
import { produce } from 'immer';
import { STATE_VERSION } from './constants';
import { createYardMap } from './map';
import { refreshHeadCandidates } from './heads';
import { generateInitialTenders } from './tender';
import { createRng } from './rng';
import { updateMissions } from './goals';
import type { GameMode, GameState } from './types';

export function sanitizeCompanyName(name: string): string {
  const clean = name.replace(/\s+/g, ' ').trim().slice(0, COMPANY_NAME_MAX_LENGTH).trim();
  return clean === '' ? DEFAULT_COMPANY_NAME : clean;
}

export function createNewGame(
  seed: number,
  companyName: string,
  mode: GameMode = 'career',
): GameState {
  const facilities = STARTING_FACILITIES.map((f, i) => ({
    id: `f${String(i + 1)}`,
    kind: f.kind,
    locationId: STARTING_LOCATION,
    level: 1,
    x: f.x,
    y: f.y,
    rotated: f.rotated,
    constructionDaysLeft: 0,
    investedUsd: FACILITIES[f.kind].buildCostUsd,
    downDays: 0,
  }));
  const base: GameState = {
    version: STATE_VERSION,
    seed: seed >>> 0,
    rng: createRng(seed),
    day: 0,
    company: {
      name: sanitizeCompanyName(companyName),
      cash: mode === 'sandbox' ? SANDBOX_STARTING_CASH_USD : STARTING_CASH_USD,
      reputation: { ...STARTING_REPUTATION },
    },
    locations: [STARTING_LOCATION],
    facilities,
    workforce: ROLE_ORDER.map((role) => ({
      locationId: STARTING_LOCATION,
      role,
      count: STARTING_WORKFORCE[role],
      skill: ROLES[role].defaultSkill,
      morale: DEFAULT_MORALE,
      training: 0,
    })),
    inventory: { ...STARTING_INVENTORY },
    market: { steelPrice: STEEL_BASE_PRICE_USD, steelHistory: [] },
    maps: { [STARTING_LOCATION]: createYardMap() },
    research: { done: [], active: null },
    materialOrders: [],
    tenders: [],
    projects: [],
    ownerRelations: {},
    competitors: COMPETITORS.map((c) => ({ id: c.id, wins: 0 })),
    progression: { level: STARTING_SHIPYARD_LEVEL, xp: 0 },
    ledger: [],
    log: [{ day: 0, kind: 'gameStarted', important: false, params: {} }],
    flags: { cashLowWarned: false },
    nextId: facilities.length + 1,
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
    mode,
    stats: {
      newbuildsDelivered: 0,
      repairsDelivered: 0,
      onTimeDeliveries: 0,
      tendersWon: 0,
      workersHired: 0,
      facilitiesBuilt: 0,
      accidents: 0,
      revenueUsd: 0,
      shipsDelivered: {},
    },
    missions: [],
    achievements: [],
    careerDone: [],
    victoryDay: null,
    tutorialStep: 0,
  };
  return produce(base, (draft) => {
    generateInitialTenders(draft);
    refreshHeadCandidates(draft);
    updateMissions(draft);
  });
}
