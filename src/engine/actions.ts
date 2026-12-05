import { produce } from 'immer';
import { FIRE_MORALE_PENALTY } from '../data/workforce';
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
  buyLand,
  moveFacility,
  removeRoad,
  sellFacility,
  targetLocation,
  upgradeFacility,
} from './construction';
import { openLocation } from './locations';
import { advanceTutorial, tutorialStepDone } from './tutorial';
import { startResearch } from './research';
import { dailyWageOf, postTransaction } from './finance';
import { isValidOrderQuantity, orderCost, placeOrder } from './materials';
import { bidBlocker, isBidWithinLimits } from './tender';
import { addLog } from './log';
import { sanitizeCompanyName } from './newGame';
import { answerEvent } from './events';
import { fireHead, hireHead } from './heads';
import { buyHedge, repayLoan, takeLoan } from './loans';
import type { Focus, GameState, LocationId, PlayerAction, Role } from './types';

const FOCUSES: readonly Focus[] = ['balanced', 'cost', 'quality', 'speed'];

function isValidCount(count: number): boolean {
  return Number.isInteger(count) && count > 0 && count <= MAX_WORKERS_PER_ACTION;
}

function findGroup(state: GameState, role: Role, locationId: LocationId) {
  return state.workforce.find((g) => g.locationId === locationId && g.role === role);
}

/**
 * Terapkan aksi pemain. Fungsi murni.
 * Aksi tidak valid mengembalikan state yang SAMA (referensi identik), sehingga UI tahu tidak ada perubahan.
 */
/** Jalankan aksi pemain lalu majukan tutorial bila langkahnya kini terpenuhi. */
export function applyAction(state: GameState, action: PlayerAction): GameState {
  const next = applyPlayerAction(state, action);
  if (next === state || next.tutorialStep < 0 || !tutorialStepDone(next, next.tutorialStep))
    return next;
  return produce(next, (draft) => {
    advanceTutorial(draft);
  });
}

function applyPlayerAction(state: GameState, action: PlayerAction): GameState {
  // Setelah bangkrut hanya bisa memuat save / game baru.
  if (state.gameOver) return state;
  switch (action.type) {
    case 'hire': {
      const location = targetLocation(state, action.locationId);
      if (!isValidCount(action.count) || location === null) return state;
      return produce(state, (draft) => {
        draft.stats.workersHired += action.count;
        const existing = findGroup(draft, action.role, location);
        if (existing) {
          existing.count += action.count;
        } else {
          draft.workforce.push({
            locationId: location,
            role: action.role,
            count: action.count,
            skill: ROLES[action.role].defaultSkill,
            morale: DEFAULT_MORALE,
            training: 0,
          });
        }
        postTransaction(draft, 'hiring', -HIRING_COST_PER_WORKER_USD * action.count);
        addLog(draft, 'hired', { role: action.role, count: action.count });
      });
    }
    case 'fire': {
      const location = targetLocation(state, action.locationId);
      if (location === null) return state;
      const group = findGroup(state, action.role, location);
      if (!isValidCount(action.count) || !group || group.count === 0) return state;
      const count = Math.min(action.count, group.count);
      return produce(state, (draft) => {
        const g = findGroup(draft, action.role, location);
        if (!g) return;
        const severance = dailyWageOf({ ...g, count }) * SEVERANCE_DAYS;
        g.count -= count;
        // PHK menurunkan moral yang tersisa.
        for (const other of draft.workforce)
          other.morale = Math.max(0, other.morale - FIRE_MORALE_PENALTY);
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
      return build(state, action.kind, action.x, action.y, action.rotated, action.locationId);
    case 'buildRoad':
      return buildRoad(state, action.tiles, action.locationId);
    case 'removeRoad':
      return removeRoad(state, action.x, action.y, action.locationId);
    case 'buyLand':
      return buyLand(state, action.block, action.locationId);
    case 'startResearch':
      return startResearch(state, action.researchId);
    case 'openLocation':
      return openLocation(state, action.locationId);
    case 'setTutorial': {
      const step = Math.trunc(action.step);
      if (!Number.isFinite(step) || step < -1 || step === state.tutorialStep) return state;
      return produce(state, (draft) => {
        draft.tutorialStep = step;
      });
    }
    case 'moveFacility':
      return moveFacility(state, action.facilityId, action.x, action.y, action.rotated);
    case 'sellFacility':
      return sellFacility(state, action.facilityId);
    case 'upgradeFacility':
      return upgradeFacility(state, action.facilityId);
    case 'setPolicy': {
      const overtime = action.overtime ?? state.policy.overtime;
      const focus = action.focus ?? state.policy.focus;
      if (!FOCUSES.includes(focus)) return state;
      if (overtime === state.policy.overtime && focus === state.policy.focus) return state;
      return produce(state, (draft) => {
        draft.policy = { overtime, focus };
      });
    }
    case 'hireHead':
      return hireHead(state, action.candidateId, action.departmentId);
    case 'fireHead':
      return fireHead(state, action.departmentId);
    case 'takeLoan':
      return takeLoan(state, action.tier, action.amountUsd);
    case 'repayLoan':
      return repayLoan(state, action.loanId, action.amountUsd);
    case 'buyHedge':
      return buyHedge(state, action.tons, action.days);
    case 'answerEvent':
      return answerEvent(state, action.optionIndex);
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
