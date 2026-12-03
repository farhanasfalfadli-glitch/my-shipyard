/**
 * PRNG mulberry32 ber-seed. State disimpan di GameState agar game bisa di-replay.
 * Fungsi di sini MEMUTASI `rng`; panggil hanya pada draft Immer atau salinan milik sendiri.
 */
export interface RngState {
  s: number;
}

export function createRng(seed: number): RngState {
  return { s: seed >>> 0 };
}

export function nextUint32(rng: RngState): number {
  rng.s = (rng.s + 0x6d2b79f5) >>> 0;
  let t = rng.s;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return (t ^ (t >>> 14)) >>> 0;
}

/** Bilangan acak di [0, 1). */
export function nextFloat(rng: RngState): number {
  return nextUint32(rng) / 4294967296;
}

/** Bilangan bulat acak di [min, max] (inklusif). */
export function nextInt(rng: RngState, min: number, max: number): number {
  return min + Math.floor(nextFloat(rng) * (max - min + 1));
}

export function chance(rng: RngState, probability: number): boolean {
  return nextFloat(rng) < probability;
}
