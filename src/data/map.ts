/** Peta galangan per lokasi (brief §3.1). */
export const MAP_WIDTH = 48;
/** Tinggi penuh peta; awalnya hanya 32 baris pertama yang dimiliki (2 baris blok). */
export const MAP_HEIGHT = 64;
/** Lahan dibeli per blok 16×16 petak (brief §3.1). */
export const LAND_BLOCK_SIZE = 16;
export const INITIAL_LAND_BLOCK_ROWS = 2;
/** Gerbang & jalan utama. */
export const GATE_Y = 16;
export const LAND_UNLOCK_LEVEL = 3;
export const LAND_BLOCK_BASE_COST_USD = 2_000_000;
/** Tiap blok berikutnya lebih mahal ×1,5. */
export const LAND_COST_GROWTH = 1.5;
/** Kolom laut di sisi kanan peta. */
export const SEA_COLUMNS = 4;
export const ROAD_COST_USD = 1_000;

export const MAX_FACILITY_LEVEL = 5;
/** Biaya upgrade ke level n = biaya bangun × 2^(n−1) (brief §3.7). */
export const UPGRADE_COST_GROWTH = 2;
/** Waktu upgrade = waktu bangun × faktor ini. */
export const UPGRADE_DAYS_FACTOR = 0.5;
/** Jual kembali: refund 50% (brief §3.1). */
export const SELL_REFUND_FRACTION = 0.5;

/** Efisiensi gedung produksi menurut jumlah kebutuhan utilitas yang terpenuhi. */
export const COVERAGE_EFFICIENCY = { all: 1, partial: 0.6, none: 0.3 } as const;
/** Bonus crane/bengkel dibatasi (brief §3.7: +10% s.d. +25%). */
export const PRODUCTION_BONUS_CAP = 0.25;
