import {
  DEPARTMENTS,
  FOCUS_EFFECTS,
  LOGISTICS_MIN_FACTOR,
  LOGISTICS_NO_WAREHOUSE_FACTOR,
  LOGISTICS_PENALTY_PER_TILE,
  STAGE_DEPARTMENTS,
} from '../data/departments';
import {
  BERTH_RANK,
  IMPRESSION_MORALE_BONUS,
  IMPRESSION_POINTS,
  MAX_IMPRESSION,
} from '../data/facilities';
import { TRAITS, type TraitEffect } from '../data/heads';
import {
  BASE_MORALE_TARGET,
  CASH_DANGER_MORALE_PENALTY,
  OVERTIME_ACCIDENT,
  OVERTIME_MORALE_PENALTY,
  OVERTIME_WAGE,
} from '../data/workforce';
import { cashStatus } from './finance';
import { footprint, isConnected, isOperational, rectDistance } from './map';
import { researchBonus, researchStageBonus } from './researchEffects';
import type {
  DepartmentId,
  Facility,
  GameState,
  LocationId,
  StageId,
  TimedModifierKey,
} from './types';

/** Level efektif gedung: gedung yang sedang di-upgrade bekerja di level lamanya; harus tersambung jalan. */
export function effectiveLevel(state: GameState, f: Facility): number {
  if (f.downDays > 0 || !isConnected(state, f)) return 0;
  return f.constructionDaysLeft > 0 ? f.level - 1 : f.level;
}

/** Level departemen = level efektif tertinggi dari gedungnya (0 = belum ada / tidak beroperasi). */
export function departmentLevel(state: GameState, id: DepartmentId): number {
  const kinds: readonly string[] = DEPARTMENTS[id].buildings;
  let best = 0;
  for (const f of state.facilities) {
    if (kinds.includes(f.kind)) best = Math.max(best, effectiveLevel(state, f));
  }
  return Math.min(5, best);
}

export function departmentValue(state: GameState, id: DepartmentId): number {
  const values = DEPARTMENTS[id].values;
  return values[departmentLevel(state, id)] ?? values[0];
}

/** Level kantor pusat membatasi level gedung lain (brief §3.2). */
export function headquartersLevel(state: GameState): number {
  return state.facilities.find((f) => f.kind === 'headOffice')?.level ?? 1;
}

function traitSum(state: GameState, key: keyof TraitEffect): number {
  let sum = 0;
  for (const head of Object.values(state.heads)) sum += TRAITS[head.trait][key] ?? 0;
  return sum;
}

function focusEffect(state: GameState, key: keyof (typeof FOCUS_EFFECTS)['balanced']): number {
  return FOCUS_EFFECTS[state.policy.focus][key] * departmentValue(state, 'ceo');
}

/** Skor kesan 0–100 dari dekorasi beroperasi (lokasi terbaik). */
export function impressionScore(state: GameState): number {
  const decorations = state.facilities.filter((f) => (IMPRESSION_POINTS[f.kind] ?? 0) > 0);
  let best = 0;
  for (const loc of state.locations) {
    let sum = 0;
    for (const f of decorations) {
      if (f.locationId === loc && isOperational(state, f)) sum += IMPRESSION_POINTS[f.kind] ?? 0;
    }
    best = Math.max(best, sum);
  }
  return Math.min(MAX_IMPRESSION, best);
}

export function impressionMoraleBonus(state: GameState): number {
  return (impressionScore(state) / MAX_IMPRESSION) * IMPRESSION_MORALE_BONUS;
}

/** Hasil kali pengali sementara dari event untuk satu kunci. */
export function timedFactor(state: GameState, key: TimedModifierKey): number {
  return state.modifiers.reduce((f, m) => (m.key === key ? f * m.factor : f), 1);
}

/**
 * Logistik (brief §3.2 Warehouse & Logistics): jarak gudang → bengkel potong-las → dock terdekat.
 * Kelebihan jarak di atas jangkauan departemen logistik memperlambat produksi.
 */
export function logisticsFactor(
  state: GameState,
  locationId: LocationId | undefined = state.locations[0],
): number {
  const ops = state.facilities.filter(
    (f) => f.locationId === locationId && isOperational(state, f),
  );
  const warehouses = ops.filter((f) => f.kind === 'warehouse');
  if (warehouses.length === 0) return LOGISTICS_NO_WAREHOUSE_FACTOR;
  const berths = ops.filter((f) => (BERTH_RANK[f.kind] ?? 0) > 0);
  if (berths.length === 0) return 1;
  const shops = ops.filter((f) => f.kind === 'cuttingWeldingShop');
  let best = Number.POSITIVE_INFINITY;
  for (const w of warehouses) {
    for (const b of berths) {
      const direct = rectDistance(footprint(w), footprint(b));
      const viaShop = shops.map(
        (s) => rectDistance(footprint(w), footprint(s)) + rectDistance(footprint(s), footprint(b)),
      );
      // Tanpa bengkel material langsung ke dock; dengan bengkel, rute lewat bengkel terdekat.
      best = Math.min(best, viaShop.length > 0 ? Math.min(...viaShop) : direct);
    }
  }
  const range = departmentValue(state, 'logistics');
  const excess = Math.max(0, best - range);
  return Math.max(LOGISTICS_MIN_FACTOR, 1 - LOGISTICS_PENALTY_PER_TILE * excess);
}

/** Pengali kecepatan produksi umum (sebelum faktor tahap). */
export function productionFactor(
  state: GameState,
  locationId: LocationId | undefined = state.locations[0],
): number {
  return (
    departmentValue(state, 'ppc') *
    departmentValue(state, 'it') *
    (1 +
      traitSum(state, 'production') +
      focusEffect(state, 'production') +
      researchBonus(state, 'production')) *
    timedFactor(state, 'production') *
    logisticsFactor(state, locationId)
  );
}

/** Pengali kecepatan untuk satu tahap (departemen terkait + Engineering untuk New Building). */
export function stageFactor(state: GameState, stage: StageId, newbuild: boolean): number {
  let f = newbuild ? departmentValue(state, 'engineering') : 1;
  for (const id of STAGE_DEPARTMENTS[stage]) f *= departmentValue(state, id);
  return f * (1 + researchStageBonus(state, stage));
}

export function materialPriceFactor(state: GameState): number {
  return (
    departmentValue(state, 'procurement') *
    (1 + traitSum(state, 'materialPrice') + researchBonus(state, 'materialPrice')) *
    timedFactor(state, 'materialPrice')
  );
}

/** Waktu kirim material ikut pengali procurement. */
export function leadTimeFactor(state: GameState): number {
  return departmentValue(state, 'procurement');
}

export function materialUseFactor(state: GameState): number {
  return departmentValue(state, 'estimating') * (1 + researchBonus(state, 'materialUse'));
}

export function defectChance(state: GameState): number {
  const f =
    1 + traitSum(state, 'defect') + focusEffect(state, 'defect') + researchBonus(state, 'defect');
  return Math.min(1, Math.max(0, departmentValue(state, 'qaqc') * f));
}

export function accidentFactor(state: GameState): number {
  return (
    departmentValue(state, 'hse') *
    Math.max(
      0,
      1 +
        traitSum(state, 'accident') +
        focusEffect(state, 'accident') +
        researchBonus(state, 'accident'),
    ) *
    timedFactor(state, 'accident') *
    (state.policy.overtime ? OVERTIME_ACCIDENT : 1)
  );
}

export function tenderCountFactor(state: GameState): number {
  return (
    departmentValue(state, 'marketing') *
    (1 + traitSum(state, 'tenderCount') + researchBonus(state, 'tenderCount')) *
    timedFactor(state, 'tenderCount')
  );
}

export function wageFactor(state: GameState): number {
  return (
    (1 + focusEffect(state, 'wages') + researchBonus(state, 'wages')) *
    (state.policy.overtime ? OVERTIME_WAGE : 1)
  );
}

export function moraleTarget(state: GameState): number {
  const target =
    BASE_MORALE_TARGET +
    departmentValue(state, 'generalAffairs') +
    traitSum(state, 'morale') +
    researchBonus(state, 'morale') +
    impressionMoraleBonus(state) -
    (state.policy.overtime ? OVERTIME_MORALE_PENALTY : 0) -
    (cashStatus(state) === 'danger' ? CASH_DANGER_MORALE_PENALTY : 0);
  return Math.min(100, Math.max(0, Math.round(target)));
}
