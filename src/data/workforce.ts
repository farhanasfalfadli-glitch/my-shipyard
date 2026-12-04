/** Moral, lembur, mogok, pelatihan, kecelakaan (brief §3.9). */
export const BASE_MORALE_TARGET = 70;
export const OVERTIME_MORALE_PENALTY = 15;
export const CASH_DANGER_MORALE_PENALTY = 10;
/** Moral bergerak ke target sebesar N poin per hari. */
export const MORALE_STEP_PER_DAY = 1;
export const FIRE_MORALE_PENALTY = 3;
/** Produktivitas × (1 + (moral − 65) / 200): moral 65 (galangan awal tanpa kantin/klinik) = netral. */
export const MORALE_NEUTRAL = 65;
export const MORALE_PRODUCTIVITY_DIVISOR = 200;

/** Lembur: progres +20%, upah +50%, risiko kecelakaan ×1,5. */
export const OVERTIME_PRODUCTION = 1.2;
export const OVERTIME_WAGE = 1.5;
export const OVERTIME_ACCIDENT = 1.5;

/** Mogok: rata-rata moral di bawah ambang → peluang per hari. */
export const STRIKE_MORALE_THRESHOLD = 30;
export const STRIKE_DAILY_CHANCE = 0.03;
export const STRIKE_MIN_DAYS = 3;
export const STRIKE_MAX_DAYS = 7;

/** Kecelakaan: peluang per hari per 100 pekerja produksi saat ada proyek di dock. */
export const ACCIDENT_CHANCE_PER_100_WORKERS = 0.004;
/** Tiap HSE Officer menurunkan risiko 10% (min. 40% risiko). */
export const HSE_OFFICER_REDUCTION = 0.1;
export const HSE_OFFICER_MIN_FACTOR = 0.4;
export const ACCIDENT_DOWN_MIN_DAYS = 3;
export const ACCIDENT_DOWN_MAX_DAYS = 10;
export const ACCIDENT_REPUTATION_LOSS = 2;

export const MAX_SKILL = 5;
