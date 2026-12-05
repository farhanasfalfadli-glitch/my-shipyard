import type { ShipType, StageId } from '../engine/types';

/** Efek riset: tambahan relatif (0,05 = +5%) yang dijumlah lalu dikalikan ke faktor terkait. */
export interface ResearchEffect {
  production?: number;
  stageSpeed?: Partial<Record<StageId, number>>;
  materialUse?: number;
  materialPrice?: number;
  tenderPrice?: number;
  tenderCount?: number;
  accident?: number;
  defect?: number;
  wages?: number;
  /** Tambahan target moral (poin). */
  morale?: number;
  /** Pengali kecepatan pelatihan. */
  training?: number;
  /** Jenis kapal yang hanya bisa ditawar setelah riset ini. */
  unlockShip?: ShipType;
}

export type ResearchBranch = 'production' | 'shipTech' | 'management';

export interface ResearchData {
  id: ResearchId;
  branch: ResearchBranch;
  costUsd: number;
  days: number;
  requires: readonly ResearchId[];
  effect: ResearchEffect;
}

export type ResearchId =
  | 'cncCutting'
  | 'modularBlocks'
  | 'robotWelding'
  | 'outfittingPreassembly'
  | 'heavyLift'
  | 'ecoHull'
  | 'electricVessels'
  | 'dualFuel'
  | 'scrubberRetrofit'
  | 'lngContainment'
  | 'erp'
  | 'lean'
  | 'hseSystem'
  | 'qualitySystem'
  | 'talentAcademy';

/** Pohon riset 3 cabang (brief §3.11). Riset butuh dana (di muka) + waktu; satu riset berjalan sekaligus. */
export const RESEARCH: readonly ResearchData[] = [
  // Produksi
  {
    id: 'cncCutting',
    branch: 'production',
    costUsd: 1_000_000,
    days: 45,
    requires: [],
    effect: { materialUse: -0.04 },
  },
  {
    id: 'modularBlocks',
    branch: 'production',
    costUsd: 1_500_000,
    days: 60,
    requires: [],
    effect: { production: 0.05 },
  },
  {
    id: 'robotWelding',
    branch: 'production',
    costUsd: 4_000_000,
    days: 90,
    requires: ['modularBlocks'],
    effect: { stageSpeed: { steelCutting: 0.1, keelLaying: 0.1 } },
  },
  {
    id: 'outfittingPreassembly',
    branch: 'production',
    costUsd: 3_000_000,
    days: 90,
    requires: ['modularBlocks'],
    effect: { stageSpeed: { outfitting: 0.12 } },
  },
  {
    id: 'heavyLift',
    branch: 'production',
    costUsd: 8_000_000,
    days: 150,
    requires: ['robotWelding'],
    effect: { production: 0.08, stageSpeed: { launching: 0.1 } },
  },
  // Teknologi kapal
  {
    id: 'ecoHull',
    branch: 'shipTech',
    costUsd: 1_500_000,
    days: 60,
    requires: [],
    effect: { tenderPrice: 0.03 },
  },
  {
    id: 'electricVessels',
    branch: 'shipTech',
    costUsd: 3_000_000,
    days: 90,
    requires: ['ecoHull'],
    effect: { tenderCount: 0.1 },
  },
  {
    id: 'dualFuel',
    branch: 'shipTech',
    costUsd: 5_000_000,
    days: 120,
    requires: ['ecoHull'],
    effect: { tenderPrice: 0.05 },
  },
  {
    id: 'scrubberRetrofit',
    branch: 'shipTech',
    costUsd: 2_000_000,
    days: 60,
    requires: ['ecoHull'],
    effect: { stageSpeed: { repairWork: 0.12 } },
  },
  {
    id: 'lngContainment',
    branch: 'shipTech',
    costUsd: 12_000_000,
    days: 180,
    requires: ['dualFuel'],
    effect: { unlockShip: 'lngCarrier' },
  },
  // Manajemen
  {
    id: 'erp',
    branch: 'management',
    costUsd: 1_000_000,
    days: 45,
    requires: [],
    effect: { materialPrice: -0.04 },
  },
  {
    id: 'lean',
    branch: 'management',
    costUsd: 2_500_000,
    days: 90,
    requires: ['erp'],
    effect: { production: 0.04, wages: -0.03 },
  },
  {
    id: 'hseSystem',
    branch: 'management',
    costUsd: 1_200_000,
    days: 60,
    requires: [],
    effect: { accident: -0.25 },
  },
  {
    id: 'qualitySystem',
    branch: 'management',
    costUsd: 2_000_000,
    days: 75,
    requires: ['hseSystem'],
    effect: { defect: -0.25 },
  },
  {
    id: 'talentAcademy',
    branch: 'management',
    costUsd: 3_000_000,
    days: 90,
    requires: ['lean'],
    effect: { morale: 4, training: 0.5 },
  },
];

export const RESEARCH_BRANCHES: readonly ResearchBranch[] = [
  'production',
  'shipTech',
  'management',
];
