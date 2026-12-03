import type { Material, RepairType, StageId } from '../engine/types';

export interface StageData {
  id: StageId;
  /** Porsi jam-orang proyek (brief §3.5 "porsi durasi"). */
  share: number;
  /** Porsi nilai kontrak yang cair saat tahap selesai. Tahap terakhir selalu membayar sisa. */
  payment: number;
  /** Tahap ini butuh slipway/dock. */
  needsBerth: boolean;
  /** Porsi material kontrak yang dipakai tahap ini. */
  materialShare: Partial<Record<Material, number>>;
}

/** Pembayaran saat kontrak New Building ditandatangani (brief §3.5). */
export const NEWBUILD_SIGNING_PAYMENT = 0.1;

/** Tahap New Building (brief §3.5): total pembayaran 10 + 15 + 20 + 20 + 35 = 100%. */
export const NEWBUILD_STAGES: readonly StageData[] = [
  {
    id: 'steelCutting',
    share: 0.1,
    payment: 0.15,
    needsBerth: false,
    materialShare: { steel: 0.3 },
  },
  { id: 'keelLaying', share: 0.25, payment: 0.2, needsBerth: true, materialShare: { steel: 0.4 } },
  {
    id: 'launching',
    share: 0.4,
    payment: 0.2,
    needsBerth: true,
    materialShare: { steel: 0.3, paint: 0.5 },
  },
  {
    id: 'outfitting',
    share: 0.2,
    payment: 0,
    needsBerth: false,
    materialShare: { machinery: 1, electronics: 1, paint: 0.5 },
  },
  { id: 'seaTrial', share: 0.05, payment: 0.35, needsBerth: false, materialShare: {} },
];

/** Repair: 50% di awal, 50% saat selesai (brief §3.6). */
export const REPAIR_UPFRONT_PAYMENT = 0.5;
export const REPAIR_STAGES: readonly StageData[] = [
  {
    id: 'repairWork',
    share: 1,
    payment: 0.5,
    needsBerth: true,
    materialShare: { steel: 1, machinery: 1, electronics: 1, paint: 1 },
  },
];

export interface RepairData {
  minDays: number;
  maxDays: number;
  /** Harga per hari kerja sebagai porsi harga acuan kapal. */
  pricePerDayFraction: number;
  hoursPerDay: number;
  materialsPerDay: Partial<Record<Material, number>>;
}

export const REPAIR_ORDER: readonly RepairType[] = [
  'docking',
  'engineOverhaul',
  'collision',
  'classSurvey',
];

export const REPAIRS: Record<RepairType, RepairData> = {
  docking: {
    minDays: 7,
    maxDays: 20,
    pricePerDayFraction: 0.004,
    hoursPerDay: 120,
    materialsPerDay: { steel: 2, paint: 1 },
  },
  engineOverhaul: {
    minDays: 10,
    maxDays: 30,
    pricePerDayFraction: 0.003,
    hoursPerDay: 100,
    materialsPerDay: { machinery: 0.1 },
  },
  collision: {
    minDays: 14,
    maxDays: 45,
    pricePerDayFraction: 0.005,
    hoursPerDay: 180,
    materialsPerDay: { steel: 8, paint: 0.5 },
  },
  classSurvey: {
    minDays: 10,
    maxDays: 25,
    pricePerDayFraction: 0.0035,
    hoursPerDay: 120,
    materialsPerDay: { steel: 3, paint: 0.5, electronics: 0.05 },
  },
};

/** Temuan tambahan saat kapal repair di dock (brief §3.6). */
export const VARIATION_CHANCE = 0.4;
/** Diperiksa sekali saat progres repair melewati porsi ini. */
export const VARIATION_TRIGGER_PROGRESS = 0.3;
export const VARIATION_EXTRA_HOURS_MIN = 0.2;
export const VARIATION_EXTRA_HOURS_MAX = 0.5;
/** Harga variation order relatif terhadap tarif kontrak per jam. */
export const VARIATION_PRICE_PREMIUM = 1.3;

/** Penalti keterlambatan dibatasi porsi nilai kontrak. */
export const PENALTY_CAP_FRACTION = 0.1;

/** Proyek selesai yang tetap disimpan untuk riwayat. */
export const DELIVERED_PROJECTS_KEPT = 20;

/** Produksi */
export const HOURS_PER_WORKER_DAY = 8;
export const PRODUCTION_ROLES = ['welder', 'fitter', 'electrician', 'painter'] as const;
/** Pengali produktivitas per skill: 0,6 + 0,2 × skill (skill 2 = 1,0). */
export const SKILL_BASE = 0.6;
export const SKILL_STEP = 0.2;
