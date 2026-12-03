import {
  COMPANY_NAME_MAX_LENGTH,
  DEFAULT_COMPANY_NAME,
  STARTING_CASH_USD,
  STARTING_INVENTORY,
  STARTING_LOCATION,
  STARTING_REPUTATION,
} from '../data/economy';
import { STARTING_FACILITIES } from '../data/facilities';
import { STEEL_BASE_PRICE_USD } from '../data/market';
import { DEFAULT_MORALE, ROLE_ORDER, ROLES, STARTING_WORKFORCE } from '../data/roles';
import { STATE_VERSION } from './constants';
import { createRng } from './rng';
import type { GameState } from './types';

export function sanitizeCompanyName(name: string): string {
  const clean = name.replace(/\s+/g, ' ').trim().slice(0, COMPANY_NAME_MAX_LENGTH).trim();
  return clean === '' ? DEFAULT_COMPANY_NAME : clean;
}

export function createNewGame(seed: number, companyName: string): GameState {
  const facilities = STARTING_FACILITIES.map((f, i) => ({
    id: `f${String(i + 1)}`,
    kind: f.kind,
    locationId: STARTING_LOCATION,
    level: f.level,
  }));
  return {
    version: STATE_VERSION,
    seed: seed >>> 0,
    rng: createRng(seed),
    day: 0,
    company: {
      name: sanitizeCompanyName(companyName),
      cash: STARTING_CASH_USD,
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
    })),
    inventory: { ...STARTING_INVENTORY },
    market: { steelPrice: STEEL_BASE_PRICE_USD },
    ledger: [],
    log: [{ day: 0, kind: 'gameStarted', important: false, params: {} }],
    flags: { cashLowWarned: false },
    nextId: facilities.length + 1,
  };
}
