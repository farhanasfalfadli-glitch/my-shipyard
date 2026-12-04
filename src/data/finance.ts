/** Pinjaman bank 3 tier (brief §3.10). Limit = porsi nilai aset + dasar; butuh reputasi minimum. */
export const LOAN_TIERS: readonly {
  ratePerYear: number;
  minReputation: number;
  assetFraction: number;
  baseLimitUsd: number;
}[] = [
  { ratePerYear: 0.06, minReputation: 40, assetFraction: 0.3, baseLimitUsd: 0 },
  { ratePerYear: 0.09, minReputation: 20, assetFraction: 0.3, baseLimitUsd: 2_000_000 },
  { ratePerYear: 0.14, minReputation: 0, assetFraction: 0.2, baseLimitUsd: 3_000_000 },
];
export const DAYS_PER_YEAR_INTEREST = 365;

/** Hedging baja: kunci harga spot, biaya premi di muka sesuai durasi (hari → porsi nilai). */
export const HEDGE_OPTIONS: readonly { days: number; premium: number }[] = [
  { days: 90, premium: 0.02 },
  { days: 180, premium: 0.035 },
  { days: 365, premium: 0.06 },
];
export const HEDGE_MAX_TONS = 5_000;

/** Kalah: kas negatif N hari berturut-turut. */
export const BANKRUPTCY_DAYS = 60;

/** Reputasi (brief §3.11). */
export const REPUTATION_ON_TIME = 3;
export const REPUTATION_LATE = -4;
export const REPUTATION_DEFECT = -3;
/** Klaim garansi saat cacat = porsi nilai kontrak. */
export const WARRANTY_CLAIM_FRACTION = 0.02;
/** Tanpa kecelakaan N hari → reputasi wilayah kantor pusat +1 tiap bulan. */
export const SAFE_DAYS_FOR_BONUS = 90;
export const SAFE_MONTH_BONUS = 1;
