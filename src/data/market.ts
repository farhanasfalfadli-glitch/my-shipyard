/** Harga baja (USD/ton) memakai random walk ber-seed (brief §3.10: ±30%/tahun). */
export const STEEL_BASE_PRICE_USD = 800;
export const STEEL_ANNUAL_VOLATILITY = 0.3;
/** Tarikan harian kembali ke harga dasar (0–1), agar harga tidak melayang tanpa batas. */
export const STEEL_MEAN_REVERSION = 0.005;
export const STEEL_MIN_FACTOR = 0.5;
export const STEEL_MAX_FACTOR = 2;

/** Harga material selain baja (USD per unit paket). Baja memakai harga pasar. */
export const MATERIAL_PRICES_USD = {
  machinery: 50_000,
  electronics: 20_000,
  paint: 5_000,
} as const;
/** Waktu kirim material (hari). */
export const MATERIAL_LEAD_DAYS = { steel: 14, machinery: 30, electronics: 21, paint: 7 } as const;
export const MAX_ORDER_QUANTITY = 100_000;
