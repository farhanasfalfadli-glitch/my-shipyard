import { PRODUCTION_ROLES } from '../data/contracts';
import {
  ACCIDENT_CHANCE_PER_100_WORKERS,
  ACCIDENT_DOWN_MAX_DAYS,
  ACCIDENT_DOWN_MIN_DAYS,
  ACCIDENT_REPUTATION_LOSS,
  HSE_OFFICER_MIN_FACTOR,
  HSE_OFFICER_REDUCTION,
  MAX_SKILL,
  MORALE_NEUTRAL,
  MORALE_PRODUCTIVITY_DIVISOR,
  MORALE_STEP_PER_DAY,
  OVERTIME_PRODUCTION,
  STRIKE_DAILY_CHANCE,
  STRIKE_MAX_DAYS,
  STRIKE_MIN_DAYS,
  STRIKE_MORALE_THRESHOLD,
} from '../data/workforce';
import { accidentFactor, departmentValue, moraleTarget } from './departments';
import { addLog } from './log';
import { changeReputation } from './reputation';
import { chance, nextInt, pickWeighted } from './rng';
import { researchBonus } from './researchEffects';
import type { GameState } from './types';

const roles: readonly string[] = PRODUCTION_ROLES;

export function productionWorkers(state: GameState): number {
  return state.workforce.filter((g) => roles.includes(g.role)).reduce((n, g) => n + g.count, 0);
}

/** Rata-rata moral tertimbang jumlah pekerja (70 jika belum ada pekerja). */
export function averageMorale(state: GameState): number {
  const total = state.workforce.reduce((n, g) => n + g.count, 0);
  if (total === 0) return 70;
  return state.workforce.reduce((sum, g) => sum + g.morale * g.count, 0) / total;
}

/** Pengali produktivitas dari moral, lembur, dan mogok (0 saat mogok). */
export function workforceFactor(state: GameState): number {
  if (state.strikeDaysLeft > 0) return 0;
  const morale = 1 + (averageMorale(state) - MORALE_NEUTRAL) / MORALE_PRODUCTIVITY_DIVISOR;
  return morale * (state.policy.overtime ? OVERTIME_PRODUCTION : 1);
}

/** Moral bergerak ke target, skill naik lewat pelatihan HRD, mogok bila moral rendah. */
export function updateWorkforce(draft: GameState): void {
  const target = moraleTarget(draft);
  const training = departmentValue(draft, 'hrd') * (1 + researchBonus(draft, 'training'));
  for (const g of draft.workforce) {
    if (g.morale < target) g.morale = Math.min(target, g.morale + MORALE_STEP_PER_DAY);
    else if (g.morale > target) g.morale = Math.max(target, g.morale - MORALE_STEP_PER_DAY);
    if (g.skill >= MAX_SKILL || g.count === 0) continue;
    g.training += training;
    if (g.training >= 1) {
      g.training = 0;
      g.skill += 1;
      addLog(draft, 'skillUp', { role: g.role, skill: g.skill });
    }
  }
  if (draft.strikeDaysLeft > 0) {
    draft.strikeDaysLeft -= 1;
    if (draft.strikeDaysLeft === 0) addLog(draft, 'strikeEnded', {});
    return;
  }
  if (averageMorale(draft) < STRIKE_MORALE_THRESHOLD && chance(draft.rng, STRIKE_DAILY_CHANCE)) {
    startStrike(draft, nextInt(draft.rng, STRIKE_MIN_DAYS, STRIKE_MAX_DAYS));
  }
}

export function startStrike(draft: GameState, days: number): void {
  draft.strikeDaysLeft = Math.max(draft.strikeDaysLeft, days);
  addLog(draft, 'strike', { days }, true);
}

/** Peluang kecelakaan hari ini (brief §3.9). */
export function accidentChance(state: GameState): number {
  const busy = state.projects.some((p) => p.status === 'active' && p.berthId !== null);
  if (!busy || state.strikeDaysLeft > 0) return 0;
  const officers = state.workforce
    .filter((g) => g.role === 'hseOfficer')
    .reduce((n, g) => n + g.count, 0);
  const officerFactor = Math.max(HSE_OFFICER_MIN_FACTOR, 1 - HSE_OFFICER_REDUCTION * officers);
  return Math.min(
    1,
    ((ACCIDENT_CHANCE_PER_100_WORKERS * productionWorkers(state)) / 100) *
      officerFactor *
      accidentFactor(state),
  );
}

/** Hentikan satu dock/slipway yang sedang dipakai selama `days` hari. */
export function stopBerth(draft: GameState, days: number): string | null {
  const used = draft.projects
    .filter((p) => p.status === 'active' && p.berthId !== null)
    .map((p) => p.berthId);
  const candidates = draft.facilities.filter((f) => used.includes(f.id));
  if (candidates.length === 0) return null;
  const berth = pickWeighted(draft.rng, candidates, () => 1);
  berth.downDays = Math.max(berth.downDays, days);
  return berth.kind;
}

export function rollAccident(draft: GameState): void {
  const p = accidentChance(draft);
  if (p <= 0 || !chance(draft.rng, p)) return;
  const days = nextInt(draft.rng, ACCIDENT_DOWN_MIN_DAYS, ACCIDENT_DOWN_MAX_DAYS);
  const facility = stopBerth(draft, days);
  if (facility === null) return;
  draft.lastAccidentDay = draft.day;
  draft.stats.accidents += 1;
  changeReputation(draft, 'all', -ACCIDENT_REPUTATION_LOSS);
  addLog(draft, 'accident', { facility, days }, true);
}

/** Dock yang berhenti pulih satu hari. */
export function recoverFacilities(draft: GameState): void {
  for (const f of draft.facilities) if (f.downDays > 0) f.downDays -= 1;
}
