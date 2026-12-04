/** Papan tender (brief §3.3). */
export const TENDERS_PER_WEEK_MIN = 2;
export const TENDERS_PER_WEEK_MAX = 4;
export const TENDER_VALID_DAYS = 14;
export const INITIAL_TENDERS = 3;
/** Porsi tender yang berupa repair. */
export const REPAIR_TENDER_SHARE = 0.4;
/** Tender untuk kapal hingga (level galangan + N) ikut muncul, walau belum bisa dikerjakan. */
export const TENDER_LEVEL_LOOKAHEAD = 1;
export const REFERENCE_PRICE_JITTER = 0.1;
export const DURATION_SLACK_MAX = 0.2;
export const PENALTY_PER_DAY_FRACTION = 0.001;
/** Reputasi minimum di wilayah pemilik, per level buka kapal (indeks = unlockLevel). */
export const MIN_REPUTATION_BY_LEVEL: readonly number[] = [0, 0, 15, 30, 45, 60];

/** Pesaing per tender dan sebaran harga tawaran mereka. */
export const COMPETITORS_PER_TENDER_MIN = 1;
export const COMPETITORS_PER_TENDER_MAX = 3;
export const COMPETITOR_PRICE_NOISE = 0.08;

/** Rumus peluang menang (logit multinomial) — lihat engine/tender.ts. */
export const PRICE_SENSITIVITY = 8;
export const DURATION_SENSITIVITY = 2;
export const REPUTATION_WEIGHT = 1;
export const RELATION_WEIGHT = 0.5;

/** Batas tawaran pemain relatif terhadap acuan. */
export const BID_PRICE_MIN_RATIO = 0.5;
export const BID_PRICE_MAX_RATIO = 1.5;
export const BID_DURATION_MIN_RATIO = 0.7;
export const BID_DURATION_MAX_RATIO = 1.5;

/** Hubungan pemilik kapal (brief §3.3). */
export const OWNER_RELATION_START = 50;
export const OWNER_RELATION_ON_TIME = 10;
export const OWNER_RELATION_LATE = -10;

/** Pesanan ulang pemilik setia (event): harga acuan +10%, satu pesaing saja. */
export const LOYAL_TENDER_PRICE_BONUS = 1.1;
