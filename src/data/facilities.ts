import type { CoverageType, FacilityKind } from '../engine/types';

export interface FacilityData {
  category: 'production' | 'office' | 'storage' | 'utility' | 'decoration';
  /** Footprint (petak) sebelum diputar: lebar sepanjang x (ke arah laut), tinggi sepanjang y. */
  width: number;
  height: number;
  /** Wajib menyentuh garis air (brief §3.1). */
  waterfront: boolean;
  /** Hanya boleh ada satu. */
  unique: boolean;
  /** Biaya bangun level 1 (USD). Level berikutnya ×2 per level. */
  buildCostUsd: number;
  buildDays: number;
  /** Biaya harian per level (USD). */
  dailyCostUsd: number;
  /** Jangkauan yang diberikan gedung ini. */
  provides?: { type: CoverageType; radius: number };
  /** Jangkauan yang dibutuhkan agar bekerja penuh. */
  needs: readonly CoverageType[];
  /** Bonus efisiensi produksi galangan (crane & bengkel, brief §3.7). */
  productionBonus: number;
}

/** Brief §3.7. Gedung kantor: level 1 USD 0,5 jt, ×2 per level, biaya harian USD 300 × level. */
export const OFFICE_BASE_BUILD_COST_USD = 500_000;
export const OFFICE_DAILY_COST_PER_LEVEL_USD = 300;
export const OFFICE_BUILD_DAYS = 30;

const PRODUCTION_NEEDS: readonly CoverageType[] = ['power', 'air'];

function production(
  width: number,
  height: number,
  buildCostUsd: number,
  buildDays: number,
  dailyCostUsd: number,
  waterfront: boolean,
  productionBonus = 0,
): FacilityData {
  return {
    category: 'production',
    width,
    height,
    waterfront,
    unique: false,
    buildCostUsd,
    buildDays,
    dailyCostUsd,
    needs: PRODUCTION_NEEDS,
    productionBonus,
  };
}

function utility(
  width: number,
  height: number,
  buildCostUsd: number,
  dailyCostUsd: number,
  provides: { type: CoverageType; radius: number },
  category: 'utility' | 'decoration' = 'utility',
): FacilityData {
  return {
    category,
    width,
    height,
    waterfront: false,
    unique: false,
    buildCostUsd,
    buildDays: category === 'decoration' ? 3 : 14,
    dailyCostUsd,
    provides,
    needs: [],
    productionBonus: 0,
  };
}

const OFFICE_NEEDS: readonly CoverageType[] = ['power'];

/** Gedung kantor departemen: biaya/level kantor brief §3.7, butuh listrik, satu per jenis. */
function office(width = 3, height = 3): FacilityData {
  return {
    category: 'office',
    width,
    height,
    waterfront: false,
    unique: true,
    buildCostUsd: OFFICE_BASE_BUILD_COST_USD,
    buildDays: OFFICE_BUILD_DAYS,
    dailyCostUsd: OFFICE_DAILY_COST_PER_LEVEL_USD,
    needs: OFFICE_NEEDS,
    productionBonus: 0,
  };
}

export const FACILITIES: Record<FacilityKind, FacilityData> = {
  // Brief §3.7 — biaya, waktu, biaya harian. Ukuran petak = keputusan desain (DECISIONS.md).
  slipwayS: production(10, 4, 3_000_000, 60, 1_500, true),
  slipwayM: production(14, 5, 8_000_000, 90, 3_000, true),
  drydockM: production(14, 6, 15_000_000, 120, 5_000, true),
  drydockL: production(18, 8, 40_000_000, 180, 10_000, true),
  drydockXL: production(22, 10, 90_000_000, 270, 20_000, true),
  cuttingWeldingShop: production(6, 4, 5_000_000, 60, 2_000, false, 0.15),
  crane50: production(2, 2, 2_000_000, 30, 500, false, 0.1),
  crane200: production(3, 3, 7_000_000, 60, 1_200, false, 0.2),
  warehouse: {
    category: 'storage',
    width: 4,
    height: 4,
    waterfront: false,
    unique: false,
    buildCostUsd: 1_500_000,
    buildDays: 30,
    dailyCostUsd: 400,
    needs: [],
    productionBonus: 0,
  },
  headOffice: {
    category: 'office',
    width: 3,
    height: 3,
    waterfront: false,
    unique: true,
    buildCostUsd: OFFICE_BASE_BUILD_COST_USD,
    buildDays: OFFICE_BUILD_DAYS,
    dailyCostUsd: OFFICE_DAILY_COST_PER_LEVEL_USD,
    needs: [],
    productionBonus: 0,
  },
  substation: utility(2, 2, 300_000, 100, { type: 'power', radius: 10 }),
  compressor: utility(2, 2, 250_000, 80, { type: 'air', radius: 8 }),
  hsePost: utility(2, 2, 100_000, 60, { type: 'hse', radius: 8 }),
  clinic: utility(2, 2, 200_000, 80, { type: 'health', radius: 10 }),
  canteen: utility(3, 2, 150_000, 60, { type: 'food', radius: 10 }),
  park: utility(2, 2, 20_000, 5, { type: 'leisure', radius: 5 }, 'decoration'),
  // Dekorasi (M5): menaikkan skor kesan; air mancur juga memberi rekreasi.
  fence: utility(1, 1, 10_000, 0, { type: 'leisure', radius: 0 }, 'decoration'),
  flagpole: utility(1, 1, 25_000, 0, { type: 'leisure', radius: 0 }, 'decoration'),
  signboard: utility(2, 1, 80_000, 10, { type: 'leisure', radius: 0 }, 'decoration'),
  anchorStatue: utility(2, 2, 250_000, 10, { type: 'leisure', radius: 3 }, 'decoration'),
  fountain: utility(2, 2, 400_000, 30, { type: 'leisure', radius: 6 }, 'decoration'),
  // Gedung departemen (M4): bengkel = produksi, sisanya kantor.
  pipeShop: production(5, 4, 3_000_000, 45, 1_200, false),
  electricalShop: production(4, 4, 2_500_000, 45, 1_000, false),
  paintShop: production(6, 4, 3_500_000, 60, 1_500, false),
  machineShop: production(4, 4, 2_500_000, 45, 1_000, false),
  commercialOffice: office(),
  estimatingOffice: office(),
  designOffice: office(),
  ppcOffice: office(),
  procurementOffice: office(),
  qcLab: office(3, 2),
  hrdOffice: office(),
  financeOffice: office(),
  legalOffice: office(2, 2),
  serverRoom: office(2, 2),
  rndCenter: office(4, 3),
};

/** Urutan menu mode bangun. */
export const BUILD_MENU: readonly {
  category: FacilityData['category'];
  kinds: readonly FacilityKind[];
}[] = [
  {
    category: 'production',
    kinds: [
      'slipwayS',
      'slipwayM',
      'drydockM',
      'drydockL',
      'drydockXL',
      'cuttingWeldingShop',
      'crane50',
      'crane200',
      'pipeShop',
      'electricalShop',
      'paintShop',
      'machineShop',
    ],
  },
  { category: 'storage', kinds: ['warehouse'] },
  {
    category: 'office',
    kinds: [
      'commercialOffice',
      'estimatingOffice',
      'designOffice',
      'ppcOffice',
      'procurementOffice',
      'qcLab',
      'hrdOffice',
      'financeOffice',
      'legalOffice',
      'serverRoom',
      'rndCenter',
    ],
  },
  { category: 'utility', kinds: ['substation', 'compressor', 'hsePost', 'clinic', 'canteen'] },
  {
    category: 'decoration',
    kinds: ['park', 'fence', 'flagpole', 'signboard', 'anchorStatue', 'fountain'],
  },
];

/** Peringkat slipway/dock: kapal bisa dikerjakan di fasilitas dengan peringkat ≥ syaratnya. */
export const BERTH_RANK: Partial<Record<FacilityKind, number>> = {
  slipwayS: 1,
  slipwayM: 2,
  drydockM: 3,
  drydockL: 4,
  drydockXL: 5,
};

/** Galangan awal di Batam (petak kiri-atas). Jalan utama di y = 16 dari gerbang ke pantai. */
export const STARTING_FACILITIES: readonly {
  kind: FacilityKind;
  x: number;
  y: number;
  rotated: boolean;
}[] = [
  { kind: 'slipwayS', x: 34, y: 12, rotated: false },
  { kind: 'warehouse', x: 24, y: 12, rotated: false },
  { kind: 'headOffice', x: 4, y: 13, rotated: false },
  { kind: 'substation', x: 30, y: 17, rotated: false },
  { kind: 'compressor', x: 32, y: 17, rotated: false },
];

/** Poin kesan dekorasi (brief §3.1: skor "kesan" saat pemilik kapal berkunjung). */
export const IMPRESSION_POINTS: Partial<Record<FacilityKind, number>> = {
  park: 3,
  fence: 1,
  flagpole: 2,
  signboard: 6,
  anchorStatue: 8,
  fountain: 10,
};
/** Skor kesan dibatasi 0–100 per lokasi. */
export const MAX_IMPRESSION = 100;
/** Kesan 100 → skor penawaran ×(1 + 0,1). */
export const IMPRESSION_BID_BONUS = 0.1;
/** Kesan 100 → target moral +5. */
export const IMPRESSION_MORALE_BONUS = 5;
