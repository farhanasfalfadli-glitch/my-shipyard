import type { FacilityKind } from '../engine/types';

export interface FacilityData {
  category: 'production' | 'office';
  /** Biaya bangun level 1 (USD). */
  buildCostUsd: number;
  buildDays: number;
  /** Biaya harian per level (USD). */
  dailyCostUsd: number;
}

/** Brief §3.7. Gedung kantor: level 1 USD 0,5 jt, ×2 per level, biaya harian USD 300 × level. */
export const OFFICE_BASE_BUILD_COST_USD = 500_000;
export const OFFICE_DAILY_COST_PER_LEVEL_USD = 300;
export const OFFICE_BUILD_DAYS = 30;

export const FACILITIES: Record<FacilityKind, FacilityData> = {
  slipwayS: { category: 'production', buildCostUsd: 3_000_000, buildDays: 60, dailyCostUsd: 1_500 },
  slipwayM: { category: 'production', buildCostUsd: 8_000_000, buildDays: 90, dailyCostUsd: 3_000 },
  drydockM: {
    category: 'production',
    buildCostUsd: 15_000_000,
    buildDays: 120,
    dailyCostUsd: 5_000,
  },
  drydockL: {
    category: 'production',
    buildCostUsd: 40_000_000,
    buildDays: 180,
    dailyCostUsd: 10_000,
  },
  drydockXL: {
    category: 'production',
    buildCostUsd: 90_000_000,
    buildDays: 270,
    dailyCostUsd: 20_000,
  },
  cuttingWeldingShop: {
    category: 'production',
    buildCostUsd: 5_000_000,
    buildDays: 60,
    dailyCostUsd: 2_000,
  },
  crane50: { category: 'production', buildCostUsd: 2_000_000, buildDays: 30, dailyCostUsd: 500 },
  crane200: { category: 'production', buildCostUsd: 7_000_000, buildDays: 60, dailyCostUsd: 1_200 },
  warehouse: { category: 'production', buildCostUsd: 1_500_000, buildDays: 30, dailyCostUsd: 400 },
  headOffice: {
    category: 'office',
    buildCostUsd: OFFICE_BASE_BUILD_COST_USD,
    buildDays: OFFICE_BUILD_DAYS,
    dailyCostUsd: OFFICE_DAILY_COST_PER_LEVEL_USD,
  },
};

/** Fasilitas awal galangan kecil di lokasi awal. */
export const STARTING_FACILITIES: readonly { kind: FacilityKind; level: number }[] = [
  { kind: 'slipwayS', level: 1 },
  { kind: 'warehouse', level: 1 },
  { kind: 'headOffice', level: 1 },
];

/** Peringkat slipway/dock: kapal bisa dikerjakan di fasilitas dengan peringkat ≥ syaratnya. */
export const BERTH_RANK: Partial<Record<FacilityKind, number>> = {
  slipwayS: 1,
  slipwayM: 2,
  drydockM: 3,
  drydockL: 4,
  drydockXL: 5,
};
