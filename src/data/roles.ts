import type { Role } from '../engine/types';

export const ROLE_ORDER: readonly Role[] = [
  'welder',
  'fitter',
  'electrician',
  'painter',
  'engineer',
  'projectManager',
  'qaqc',
  'hseOfficer',
];

/** Gaji harian dasar (USD) di lokasi dengan pengali upah 1,0 (Batam), dan skill awal 1–5. */
export const ROLES: Record<Role, { dailyWageUsd: number; defaultSkill: number }> = {
  welder: { dailyWageUsd: 40, defaultSkill: 2 },
  fitter: { dailyWageUsd: 40, defaultSkill: 2 },
  electrician: { dailyWageUsd: 45, defaultSkill: 2 },
  painter: { dailyWageUsd: 35, defaultSkill: 2 },
  engineer: { dailyWageUsd: 90, defaultSkill: 3 },
  projectManager: { dailyWageUsd: 150, defaultSkill: 3 },
  qaqc: { dailyWageUsd: 70, defaultSkill: 3 },
  hseOfficer: { dailyWageUsd: 60, defaultSkill: 3 },
};

export const STARTING_WORKFORCE: Record<Role, number> = {
  welder: 20,
  fitter: 10,
  electrician: 5,
  painter: 5,
  engineer: 3,
  projectManager: 1,
  qaqc: 2,
  hseOfficer: 1,
};

export const DEFAULT_MORALE = 70;
export const HIRING_COST_PER_WORKER_USD = 200;
/** Pesangon PHK = N hari gaji per pekerja. */
export const SEVERANCE_DAYS = 7;
export const MAX_WORKERS_PER_ACTION = 100;
