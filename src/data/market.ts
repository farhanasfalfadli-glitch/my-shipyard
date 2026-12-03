/** Harga baja (USD/ton) memakai random walk ber-seed (brief §3.10: ±30%/tahun). */
export const STEEL_BASE_PRICE_USD = 800;
export const STEEL_ANNUAL_VOLATILITY = 0.3;
/** Tarikan harian kembali ke harga dasar (0–1), agar harga tidak melayang tanpa batas. */
export const STEEL_MEAN_REVERSION = 0.005;
export const STEEL_MIN_FACTOR = 0.5;
export const STEEL_MAX_FACTOR = 2;
