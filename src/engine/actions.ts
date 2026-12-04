import { produce } from 'immer';
import {
  DEFAULT_MORALE,
  HIRING_COST_PER_WORKER_USD,
  MAX_WORKERS_PER_ACTION,
  ROLES,
  SEVERANCE_DAYS,
} from '../data/roles';
import {
  build,
  buildRoad,
  moveFacility,
  removeRoad,
  sellFacility,
  upgradeFacility,
} from './construction';
import { dailyWageOf, postTransaction } from './finance';
import { isValidOrderQuantity, orderCost, placeOrder } from './materials';
import { bidBlocker, isBidWithinLimits } from './tender';
import { addLog } from './log';
import { sanitizeCompanyName } from './newGame';
import type { GameState, PlayerAction, Role } from './types';

function isValidCount(count: number): boolean {
  return Number.isInteger(count) && count > 0 && count <= MAX_WORKERS_PER_ACTION;
}

function headquarters(state: GameState) {
  const hq = state.locations[0];
  if (hq === undefined) throw new Error('Game tidak punya lokasi');
  return hq;
}

function findGroup(state: GameState, role: Role) {
  const hq = headquarters(state);
  return state.workforce.find((g) => g.locationId === hq && g.role === role);
}

/**
 * Terapkan aksi pemain. Fungsi murni.
 * Aksi tidak valid mengembalikan state yang SAMA (referensi identik), sehingga UI tahu tidak ada perubahan.
 */
export function applyAction(state: GameState, action: PlayerAction): GameState {
  switch (action.type) {
    case 'hire': {
      if (!isValidCount(action.count)) return state;
      return produce(state, (draft) => {
        const existing = findGroup(draft, action.role);
        if (existing) {
          existing.count += action.count;
        } else {
          draft.workforce.push({
            locationId: headquarters(draft),
            role: action.role,
            count: action.count,
            skill: ROLES[action.role].defaultSkill,
            morale: DEFAULT_MORALE,
          });
        }
        postTransaction(draft, 'hiring', -HIRING_COST_PER_WORKER_USD * action.count);
        addLog(draft, 'hired', { role: action.role, count: action.count });
      });
    }
    case 'fire': {
      const group = findGroup(state, action.role);
      if (!isValidCount(action.count) || !group || group.count === 0) return state;
      const count = Math.min(action.count, group.count);
      return produce(state, (draft) => {
        const g = findGroup(draft, action.role);
        if (!g) return;
        const severance = dailyWageOf({ ...g, count }) * SEVERANCE_DAYS;
        g.count -= count;
        postTransaction(draft, 'severance', -severance);
        addLog(draft, 'fired', { role: action.role, count });
      });
    }
    case 'bid': {
      const tender = state.tenders.find((t) => t.id === action.tenderId);
      const bid = { priceUsd: action.priceUsd, durationDays: action.durationDays };
      if (!tender || bidBlocker(state, tender) !== null || !isBidWithinLimits(tender, bid)) {
        return state;
      }
      return produce(state, (draft) => {
        const t = draft.tenders.find((x) => x.id === action.tenderId);
        if (t) t.bid = bid;
      });
    }
    case 'withdrawBid': {
      const tender = state.tenders.find((t) => t.id === action.tenderId);
      if (!tender?.bid) return state;
      return produce(state, (draft) => {
        const t = draft.tenders.find((x) => x.id === action.tenderId);
        if (t) t.bid = null;
      });
    }
    case 'orderMaterial': {
      if (!isValidOrderQuantity(action.quantity)) return state;
      if (orderCost(state, action.material, action.quantity) > state.company.cash) return state;
      return produce(state, (draft) => {
        placeOrder(draft, action.material, action.quantity);
      });
    }
    case 'answerVariation': {
      const project = state.projects.find((p) => p.id === action.projectId);
      if (project?.status !== 'active' || project.variation?.status !== 'offered') return state;
      return produce(state, (draft) => {
        const p = draft.projects.find((x) => x.id === action.projectId);
        const v = p?.variation;
        if (!p || !v) return;
        if (action.accept) {
          v.status = 'accepted';
          p.totalHours += v.extraHours;
          p.contractValueUsd += v.priceUsd;
          // Rencana kerja ikut mundur sebanding jam tambahan.
          const plannedDays = p.deadlineDay - p.signedDay;
          p.deadlineDay += Math.ceil((plannedDays * v.extraHours) / (p.totalHours - v.extraHours));
          addLog(draft, 'variationAccepted', { shipType: p.shipType, priceUsd: v.priceUsd });
        } else {
          v.status = 'declined';
          addLog(draft, 'variationDeclined', { shipType: p.shipType });
        }
      });
    }
    case 'build':
      return build(state, action.kind, action.x, action.y, action.rotated);
    case 'buildRoad':
      return buildRoad(state, action.tiles);
    case 'removeRoad':
      return removeRoad(state, action.x, action.y);
    case 'moveFacility':
      return moveFacility(state, action.facilityId, action.x, action.y, action.rotated);
    case 'sellFacility':
      return sellFacility(state, action.facilityId);
    case 'upgradeFacility':
      return upgradeFacility(state, action.facilityId);
    case 'renameCompany': {
      const name = sanitizeCompanyName(action.name);
      if (name === state.company.name) return state;
      return produce(state, (draft) => {
        draft.company.name = name;
        addLog(draft, 'renamed', { name });
      });
    }
  }
}
