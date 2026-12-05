import type { CompanyStats, MissionKind, Region, ShipType } from '../engine/types';

type NumericStat = Exclude<keyof CompanyStats, 'shipsDelivered'>;

/** Syarat deklaratif untuk pencapaian & target karier (dievaluasi di engine/goals.ts). */
export type GoalCondition =
  | { type: 'stat'; stat: NumericStat; min: number }
  | { type: 'level'; min: number }
  | { type: 'locations'; min: number }
  | { type: 'shipDelivered'; ship: ShipType; min: number }
  | { type: 'reputation'; region: Region | 'any'; min: number }
  | { type: 'cash'; min: number }
  | { type: 'workers'; min: number }
  | { type: 'research'; min: number }
  | { type: 'safeDays'; min: number }
  | { type: 'valuation'; min: number }
  | { type: 'impression'; min: number };

export type AchievementId =
  | 'firstShip'
  | 'firstRepair'
  | 'fleet10'
  | 'repairs25'
  | 'punctual20'
  | 'dealmaker10'
  | 'level5'
  | 'level10'
  | 'level20'
  | 'secondYard'
  | 'globalGroup'
  | 'lngBuilder'
  | 'cash100m'
  | 'workforce500'
  | 'safeYear'
  | 'trusted'
  | 'showcase'
  | 'innovator';

export type CareerGoalId =
  'firstShip' | 'level5' | 'secondYard' | 'firstTanker' | 'europe50' | 'firstLng' | 'billion';

export interface GoalData<Id extends string = string> {
  id: Id;
  condition: GoalCondition;
  rewardXp: number;
  rewardUsd: number;
}

/** Pencapaian (brief §3.1). */
export const ACHIEVEMENTS: readonly GoalData<AchievementId>[] = [
  {
    id: 'firstShip',
    condition: { type: 'stat', stat: 'newbuildsDelivered', min: 1 },
    rewardXp: 150,
    rewardUsd: 0,
  },
  {
    id: 'firstRepair',
    condition: { type: 'stat', stat: 'repairsDelivered', min: 1 },
    rewardXp: 100,
    rewardUsd: 0,
  },
  {
    id: 'fleet10',
    condition: { type: 'stat', stat: 'newbuildsDelivered', min: 10 },
    rewardXp: 600,
    rewardUsd: 0,
  },
  {
    id: 'repairs25',
    condition: { type: 'stat', stat: 'repairsDelivered', min: 25 },
    rewardXp: 600,
    rewardUsd: 0,
  },
  {
    id: 'punctual20',
    condition: { type: 'stat', stat: 'onTimeDeliveries', min: 20 },
    rewardXp: 600,
    rewardUsd: 0,
  },
  {
    id: 'dealmaker10',
    condition: { type: 'stat', stat: 'tendersWon', min: 10 },
    rewardXp: 400,
    rewardUsd: 0,
  },
  { id: 'level5', condition: { type: 'level', min: 5 }, rewardXp: 0, rewardUsd: 1_000_000 },
  { id: 'level10', condition: { type: 'level', min: 10 }, rewardXp: 0, rewardUsd: 5_000_000 },
  { id: 'level20', condition: { type: 'level', min: 20 }, rewardXp: 0, rewardUsd: 20_000_000 },
  { id: 'secondYard', condition: { type: 'locations', min: 2 }, rewardXp: 500, rewardUsd: 0 },
  { id: 'globalGroup', condition: { type: 'locations', min: 6 }, rewardXp: 3_000, rewardUsd: 0 },
  {
    id: 'lngBuilder',
    condition: { type: 'shipDelivered', ship: 'lngCarrier', min: 1 },
    rewardXp: 3_000,
    rewardUsd: 0,
  },
  { id: 'cash100m', condition: { type: 'cash', min: 100_000_000 }, rewardXp: 1_000, rewardUsd: 0 },
  { id: 'workforce500', condition: { type: 'workers', min: 500 }, rewardXp: 800, rewardUsd: 0 },
  { id: 'safeYear', condition: { type: 'safeDays', min: 365 }, rewardXp: 500, rewardUsd: 0 },
  {
    id: 'trusted',
    condition: { type: 'reputation', region: 'any', min: 80 },
    rewardXp: 800,
    rewardUsd: 0,
  },
  { id: 'showcase', condition: { type: 'impression', min: 50 }, rewardXp: 300, rewardUsd: 0 },
  { id: 'innovator', condition: { type: 'research', min: 15 }, rewardXp: 2_000, rewardUsd: 0 },
];

/** Mode Karier: target bertingkat, dikerjakan berurutan (brief §3.10). */
export const CAREER_GOALS: readonly GoalData<CareerGoalId>[] = [
  {
    id: 'firstShip',
    condition: { type: 'stat', stat: 'newbuildsDelivered', min: 1 },
    rewardXp: 200,
    rewardUsd: 500_000,
  },
  { id: 'level5', condition: { type: 'level', min: 5 }, rewardXp: 300, rewardUsd: 2_000_000 },
  {
    id: 'secondYard',
    condition: { type: 'locations', min: 2 },
    rewardXp: 500,
    rewardUsd: 5_000_000,
  },
  {
    id: 'firstTanker',
    condition: { type: 'shipDelivered', ship: 'tanker', min: 1 },
    rewardXp: 800,
    rewardUsd: 5_000_000,
  },
  {
    id: 'europe50',
    condition: { type: 'reputation', region: 'europe', min: 50 },
    rewardXp: 1_000,
    rewardUsd: 10_000_000,
  },
  {
    id: 'firstLng',
    condition: { type: 'shipDelivered', ship: 'lngCarrier', min: 1 },
    rewardXp: 2_000,
    rewardUsd: 20_000_000,
  },
  {
    id: 'billion',
    condition: { type: 'valuation', min: 1_000_000_000 },
    rewardXp: 0,
    rewardUsd: 0,
  },
];

/** Misi (brief §3.1). "Harian" & "mingguan" dipetakan ke waktu game: singkat 30 hari, besar 90 hari. */
export const MISSION_DAYS = { short: 30, long: 90 } as const;
export const MISSION_SLOTS = { short: 2, long: 1 } as const;

export interface MissionTemplate {
  kind: MissionKind;
  span: 'short' | 'long';
  /** Target = base + perLevel × level galangan (dibulatkan). noAccidents: target selalu 0. */
  base: number;
  perLevel: number;
}

export const MISSION_TEMPLATES: readonly MissionTemplate[] = [
  { kind: 'winTenders', span: 'short', base: 1, perLevel: 0.2 },
  { kind: 'hireWorkers', span: 'short', base: 10, perLevel: 2 },
  { kind: 'buildFacilities', span: 'short', base: 2, perLevel: 0.1 },
  { kind: 'deliverRepairs', span: 'short', base: 1, perLevel: 0 },
  { kind: 'noAccidents', span: 'short', base: 0, perLevel: 0 },
  { kind: 'earnRevenue', span: 'short', base: 2_000_000, perLevel: 1_500_000 },
  { kind: 'deliverShips', span: 'long', base: 1, perLevel: 0.15 },
  { kind: 'onTimeDeliveries', span: 'long', base: 2, perLevel: 0.1 },
  { kind: 'deliverRepairs', span: 'long', base: 2, perLevel: 0.2 },
  { kind: 'noAccidents', span: 'long', base: 0, perLevel: 0 },
  { kind: 'earnRevenue', span: 'long', base: 8_000_000, perLevel: 6_000_000 },
];

/** Hadiah misi = base + perLevel × level. */
export const MISSION_REWARD = {
  short: { xp: 80, xpPerLevel: 15, usdPerLevel: 50_000 },
  long: { xp: 250, xpPerLevel: 40, usdPerLevel: 200_000 },
} as const;

/** Sandbox: modal besar, tanpa target, tanpa kalah. */
export const SANDBOX_STARTING_CASH_USD = 100_000_000;
