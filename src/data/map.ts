/** Peta galangan per lokasi (brief §3.1). */
export const MAP_WIDTH = 48;
export const MAP_HEIGHT = 32;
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
