import type { DepartmentId, FacilityKind, StageId } from '../engine/types';

/**
 * 22 departemen (brief §3.2). Level departemen = level gedungnya yang beroperasi tertinggi (0 = belum ada).
 * `values[level]` = nilai efek pada level 0–5. Level 0 adalah "efek jika lemah".
 */
export interface DepartmentData {
  buildings: readonly FacilityKind[];
  /** Arti nilai efek (kunci i18n `dept.effect.<effect>`). */
  effect: DepartmentEffect;
  values: readonly [number, number, number, number, number, number];
}

export type DepartmentEffect =
  | 'policyStrength'
  | 'tenderCount'
  | 'materialUse'
  | 'newbuildSpeed'
  | 'productionSpeed'
  | 'materialPrice'
  | 'logisticsRange'
  | 'stageSpeed'
  | 'defectChance'
  | 'accidentRisk'
  | 'breakdownRisk'
  | 'trainingRate'
  | 'interestDelta'
  | 'penaltyFactor'
  | 'efficiency'
  | 'researchSpeed'
  | 'moraleBonus';

export const DEPARTMENT_ORDER: readonly DepartmentId[] = [
  'ceo',
  'marketing',
  'estimating',
  'engineering',
  'ppc',
  'procurement',
  'logistics',
  'hull',
  'outfitting',
  'electrical',
  'painting',
  'docking',
  'repairWorkshop',
  'qaqc',
  'hse',
  'maintenance',
  'hrd',
  'finance',
  'legal',
  'it',
  'rnd',
  'generalAffairs',
];

/** Departemen produksi = bonus saja (level 0 netral) agar kapal pertama tetap tepat waktu. */
const STAGE_SPEED = [1, 1.05, 1.1, 1.15, 1.2, 1.25] as const;

export const DEPARTMENTS: Record<DepartmentId, DepartmentData> = {
  // Kekuatan kebijakan fokus (pengali bonus/malus kebijakan).
  ceo: { buildings: ['headOffice'], effect: 'policyStrength', values: [0, 1, 1.25, 1.5, 1.75, 2] },
  // Pengali jumlah tender mingguan.
  marketing: {
    buildings: ['commercialOffice'],
    effect: 'tenderCount',
    values: [0.85, 1, 1.15, 1.3, 1.45, 1.6],
  },
  // Pengali pemakaian material (estimasi meleset = boros).
  estimating: {
    buildings: ['estimatingOffice'],
    effect: 'materialUse',
    values: [1.05, 1, 0.98, 0.96, 0.94, 0.92],
  },
  // Pengali kecepatan New Building (gambar kerja).
  engineering: {
    buildings: ['designOffice'],
    effect: 'newbuildSpeed',
    values: [1, 1.03, 1.06, 1.09, 1.12, 1.15],
  },
  // Pengali kecepatan semua produksi (jadwal rapi).
  ppc: {
    buildings: ['ppcOffice'],
    effect: 'productionSpeed',
    values: [1, 1.02, 1.04, 1.06, 1.08, 1.1],
  },
  // Pengali harga & waktu kirim material.
  procurement: {
    buildings: ['procurementOffice'],
    effect: 'materialPrice',
    values: [1.05, 1, 0.98, 0.96, 0.94, 0.92],
  },
  // Jarak gudang→bengkel→dock (petak) tanpa penalti logistik.
  logistics: {
    buildings: ['warehouse'],
    effect: 'logisticsRange',
    values: [0, 12, 16, 20, 24, 28],
  },
  hull: { buildings: ['cuttingWeldingShop'], effect: 'stageSpeed', values: STAGE_SPEED },
  outfitting: { buildings: ['pipeShop'], effect: 'stageSpeed', values: STAGE_SPEED },
  electrical: { buildings: ['electricalShop'], effect: 'stageSpeed', values: STAGE_SPEED },
  painting: { buildings: ['paintShop'], effect: 'stageSpeed', values: STAGE_SPEED },
  docking: {
    buildings: ['slipwayS', 'slipwayM', 'drydockM', 'drydockL', 'drydockXL'],
    effect: 'stageSpeed',
    values: STAGE_SPEED,
  },
  repairWorkshop: { buildings: ['machineShop'], effect: 'stageSpeed', values: STAGE_SPEED },
  // Peluang cacat saat penyerahan kapal.
  qaqc: {
    buildings: ['qcLab'],
    effect: 'defectChance',
    values: [0.25, 0.15, 0.1, 0.07, 0.05, 0.03],
  },
  // Pengali risiko kecelakaan.
  hse: { buildings: ['hsePost'], effect: 'accidentRisk', values: [1.3, 1, 0.8, 0.65, 0.5, 0.4] },
  // Pengali peluang kerusakan crane (event).
  maintenance: {
    buildings: ['substation', 'compressor'],
    effect: 'breakdownRisk',
    values: [2, 1, 0.8, 0.6, 0.5, 0.4],
  },
  // Progres pelatihan skill per hari.
  hrd: {
    buildings: ['hrdOffice'],
    effect: 'trainingRate',
    values: [0, 0.004, 0.006, 0.008, 0.01, 0.012],
  },
  // Tambahan bunga pinjaman per tahun.
  finance: {
    buildings: ['financeOffice'],
    effect: 'interestDelta',
    values: [0.02, 0, -0.005, -0.01, -0.015, -0.02],
  },
  // Pengali penalti & klaim.
  legal: {
    buildings: ['legalOffice'],
    effect: 'penaltyFactor',
    values: [1.15, 1, 0.9, 0.8, 0.7, 0.6],
  },
  // Bonus efisiensi umum (ERP).
  it: {
    buildings: ['serverRoom'],
    effect: 'efficiency',
    values: [1, 1.01, 1.02, 1.04, 1.06, 1.08],
  },
  // Pengali kecepatan riset (pohon riset di M5).
  rnd: { buildings: ['rndCenter'], effect: 'researchSpeed', values: [0.5, 1, 1.25, 1.5, 1.75, 2] },
  // Tambahan target moral pekerja.
  generalAffairs: {
    buildings: ['canteen', 'clinic'],
    effect: 'moraleBonus',
    values: [-5, 0, 3, 6, 9, 12],
  },
};

/** Departemen yang mempercepat tiap tahap produksi. */
export const STAGE_DEPARTMENTS: Record<StageId, readonly DepartmentId[]> = {
  steelCutting: ['hull'],
  keelLaying: ['hull', 'docking'],
  launching: ['painting', 'docking'],
  outfitting: ['outfitting'],
  seaTrial: ['electrical'],
  repairWork: ['docking', 'repairWorkshop'],
};

/** Kebijakan fokus pada kekuatan 1 (dikali nilai CEO). */
export const FOCUS_EFFECTS = {
  balanced: { production: 0, wages: 0, defect: 0, accident: 0 },
  cost: { production: 0, wages: -0.05, defect: 0.3, accident: 0 },
  quality: { production: -0.05, wages: 0, defect: -0.4, accident: 0 },
  speed: { production: 0.05, wages: 0, defect: 0.2, accident: 0.2 },
} as const;

/** Logistik: tanpa gudang beroperasi, dan penalti per petak kelebihan jarak. */
export const LOGISTICS_NO_WAREHOUSE_FACTOR = 0.8;
export const LOGISTICS_PENALTY_PER_TILE = 0.01;
export const LOGISTICS_MIN_FACTOR = 0.7;
