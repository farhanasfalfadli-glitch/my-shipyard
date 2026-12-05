import {
  ACHIEVEMENTS,
  CAREER_GOALS,
  MISSION_DAYS,
  MISSION_REWARD,
  MISSION_SLOTS,
  MISSION_TEMPLATES,
  type GoalCondition,
  type CareerGoalId,
  type GoalData,
} from '../data/goals';
import { impressionScore } from './departments';
import { postTransaction } from './finance';
import { newId } from './ids';
import { assetValue, loanOutstanding } from './loans';
import { addLog } from './log';
import { addXp } from './progression';
import { pickWeighted } from './rng';
import type { GameState, Mission, MissionKind } from './types';

/** Valuasi perusahaan = kas + nilai investasi gedung − utang. */
export function valuation(state: GameState): number {
  return state.company.cash + assetValue(state) - loanOutstanding(state);
}

export function totalWorkers(state: GameState): number {
  return state.workforce.reduce((sum, g) => sum + g.count, 0);
}

export function safeDays(state: GameState): number {
  return state.day - (state.lastAccidentDay ?? 0);
}

/** Nilai sekarang & target sebuah syarat (untuk progres di UI). */
export function conditionProgress(
  state: GameState,
  c: GoalCondition,
): { value: number; target: number } {
  const target = c.min;
  switch (c.type) {
    case 'stat':
      return { value: state.stats[c.stat], target };
    case 'level':
      return { value: state.progression.level, target };
    case 'locations':
      return { value: state.locations.length, target };
    case 'shipDelivered':
      return { value: state.stats.shipsDelivered[c.ship] ?? 0, target };
    case 'reputation': {
      const r = state.company.reputation;
      return {
        value: c.region === 'any' ? Math.max(r.asia, r.europe, r.americas) : r[c.region],
        target,
      };
    }
    case 'cash':
      return { value: state.company.cash, target };
    case 'workers':
      return { value: totalWorkers(state), target };
    case 'research':
      return { value: state.research.done.length, target };
    case 'safeDays':
      return { value: safeDays(state), target };
    case 'valuation':
      return { value: valuation(state), target };
    case 'impression':
      return { value: impressionScore(state), target };
  }
}

export function conditionMet(state: GameState, c: GoalCondition): boolean {
  const p = conditionProgress(state, c);
  return p.value >= p.target;
}

function grant(draft: GameState, goal: GoalData): void {
  addXp(draft, goal.rewardXp);
  if (goal.rewardUsd > 0) postTransaction(draft, 'reward', goal.rewardUsd);
}

export function checkAchievements(draft: GameState): void {
  for (const a of ACHIEVEMENTS) {
    if (draft.achievements.includes(a.id) || !conditionMet(draft, a.condition)) continue;
    draft.achievements.push(a.id);
    grant(draft, a);
    addLog(draft, 'achievement', { achievement: a.id });
  }
}

/** Target karier berikutnya yang belum tercapai (null = semua selesai / sandbox). */
export function currentCareerGoal(state: GameState): GoalData<CareerGoalId> | null {
  if (state.mode !== 'career') return null;
  return CAREER_GOALS[state.careerDone.length] ?? null;
}

export function checkCareer(draft: GameState): void {
  for (;;) {
    const goal = currentCareerGoal(draft);
    if (!goal || !conditionMet(draft, goal.condition)) return;
    draft.careerDone.push(goal.id);
    grant(draft, goal);
    addLog(draft, 'careerGoal', { goal: goal.id }, true);
    if (draft.careerDone.length === CAREER_GOALS.length) {
      draft.victoryDay = draft.day;
      addLog(draft, 'careerWon', {}, true);
    }
  }
}

// ---------------------------------------------------------------- misi

export function missionStat(state: GameState, kind: MissionKind): number {
  const s = state.stats;
  switch (kind) {
    case 'deliverShips':
      return s.newbuildsDelivered;
    case 'deliverRepairs':
      return s.repairsDelivered;
    case 'winTenders':
      return s.tendersWon;
    case 'hireWorkers':
      return s.workersHired;
    case 'buildFacilities':
      return s.facilitiesBuilt;
    case 'earnRevenue':
      return s.revenueUsd;
    case 'onTimeDeliveries':
      return s.onTimeDeliveries;
    case 'noAccidents':
      return s.accidents;
  }
}

/** Progres misi: untuk noAccidents = hari tanpa kecelakaan yang sudah dilalui. */
export function missionProgress(state: GameState, m: Mission): { value: number; target: number } {
  if (m.kind === 'noAccidents') {
    return { value: Math.min(m.endDay, state.day) - m.startDay, target: m.endDay - m.startDay };
  }
  return { value: missionStat(state, m.kind) - m.baseline, target: m.target };
}

function createMission(draft: GameState, span: 'short' | 'long'): Mission {
  const taken = new Set(draft.missions.map((m) => m.kind));
  const pool = MISSION_TEMPLATES.filter((t) => t.span === span && !taken.has(t.kind));
  const template = pickWeighted(draft.rng, pool, () => 1);
  const level = draft.progression.level;
  const reward = MISSION_REWARD[span];
  const raw = template.base + template.perLevel * level;
  const target = template.kind === 'noAccidents' ? 0 : Math.max(1, Math.round(raw));
  return {
    id: newId(draft, 'm'),
    span,
    kind: template.kind,
    target,
    baseline: missionStat(draft, template.kind),
    startDay: draft.day,
    endDay: draft.day + MISSION_DAYS[span],
    rewardXp: reward.xp + reward.xpPerLevel * level,
    rewardUsd: reward.usdPerLevel * level,
  };
}

/** Selesaikan/gagalkan misi lalu isi slot kosong. */
export function updateMissions(draft: GameState): void {
  const keep: Mission[] = [];
  for (const m of draft.missions) {
    const p = missionProgress(draft, m);
    const failedSafety = m.kind === 'noAccidents' && missionStat(draft, m.kind) > m.baseline;
    if (
      !failedSafety &&
      p.value >= p.target &&
      (m.kind !== 'noAccidents' || draft.day >= m.endDay)
    ) {
      addXp(draft, m.rewardXp);
      postTransaction(draft, 'reward', m.rewardUsd);
      addLog(draft, 'missionCompleted', {
        mission: m.kind,
        xp: m.rewardXp,
        rewardUsd: m.rewardUsd,
      });
    } else if (failedSafety || draft.day >= m.endDay) {
      addLog(draft, 'missionFailed', { mission: m.kind });
    } else {
      keep.push(m);
    }
  }
  draft.missions = keep;
  for (const span of ['short', 'long'] as const) {
    while (draft.missions.filter((m) => m.span === span).length < MISSION_SLOTS[span]) {
      draft.missions.push(createMission(draft, span));
    }
  }
}
