/** Versi skema GameState/save. Naikkan + tambah langkah di `migrate()` (engine/save.ts) saat skema berubah. */
export const STATE_VERSION = 2;
/** Ledger disimpan maksimal 24 bulan (brief §4.3). */
export const LEDGER_MONTHS_KEPT = 24;
export const LOG_MAX_ENTRIES = 200;
