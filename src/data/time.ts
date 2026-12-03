/** Tahun kalender pada hari 0 (1 Januari). */
export const START_YEAR = 2027;

/** Kecepatan game: hari per detik (brief §3). 0 = pause. */
export const SPEEDS = [0, 1, 3, 10] as const;
export type Speed = (typeof SPEEDS)[number];

export const MS_PER_DAY_AT_1X = 1000;
