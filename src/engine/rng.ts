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

/** Bilangan acak di [min, max). */
export function nextRange(rng: RngState, min: number, max: number): number {
  return min + nextFloat(rng) * (max - min);
}

/** Pilih satu elemen dengan bobot. Daftar tidak boleh kosong. */
export function pickWeighted<T>(
  rng: RngState,
  items: readonly T[],
  weight: (item: T) => number,
): T {
  const total = items.reduce((sum, item) => sum + weight(item), 0);
  let roll = nextFloat(rng) * total;
  for (const item of items) {
    roll -= weight(item);
    if (roll < 0) return item;
  }
  const last = items[items.length - 1];
  if (last === undefined) throw new Error('pickWeighted: daftar kosong');
  return last;
}

/** Ambil `count` elemen berbeda secara acak (urutan hasil mengikuti pengambilan). */
export function sample<T>(rng: RngState, items: readonly T[], count: number): T[] {
  const pool = [...items];
  const result: T[] = [];
  while (result.length < count && pool.length > 0) {
    const index = nextInt(rng, 0, pool.length - 1);
    const [item] = pool.splice(index, 1);
    if (item !== undefined) result.push(item);
  }
  return result;
}
