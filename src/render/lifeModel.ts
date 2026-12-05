import type { GameState, LocationId } from '../engine';

/** Batas objek bergerak (brief §7: ≥ 50 fps dengan 500 objek bergerak). */
export const MAX_WORKERS = 400;
export const MAX_VEHICLES = 100;
export const WORKERS_PER_SPRITE = 3;
/** Kecepatan dalam petak per detik nyata. */
export const WORKER_SPEED = 1.2;
export const VEHICLE_SPEED = 3.2;
/** Lama satu siklus siang-malam (detik nyata). */
export const DAY_NIGHT_SECONDS = 90;
/** Seberapa gelap adegan di puncak malam (0 = tidak berubah, 1 = hitam). */
export const NIGHT_DARKNESS = 0.68;
export const RAIN_DROPS = 160;

export interface LifeTargets {
  workers: number;
  vehicles: number;
}

/** Jumlah objek bergerak yang ditampilkan untuk satu lokasi (dibatasi demi performa). */
export function lifeTargets(game: GameState, locationId: LocationId): LifeTargets {
  const people = game.workforce
    .filter((g) => g.locationId === locationId)
    .reduce((sum, g) => sum + g.count, 0);
  const active = game.projects.filter(
    (p) => p.status === 'active' && p.locationId === locationId,
  ).length;
  const deliveries = game.materialOrders.length;
  return {
    workers: Math.min(MAX_WORKERS, Math.ceil(people / WORKERS_PER_SPRITE)),
    vehicles: Math.min(MAX_VEHICLES, 2 + active * 3 + deliveries * 2),
  };
}

/** Tingkat gelap malam 0..1 untuk waktu nyata `seconds` (kurva kosinus halus). */
export function nightLevel(seconds: number): number {
  const phase = (seconds % DAY_NIGHT_SECONDS) / DAY_NIGHT_SECONDS;
  return Math.max(0, -Math.cos(phase * Math.PI * 2));
}

/**
 * Warna tint adegan untuk tingkat malam 0..1: makin gelap dan kebiruan.
 * Lampu (jendela, lampu jalan) digambar di lapisan terpisah yang tidak ikut ditint.
 */
export function nightTint(level: number): number {
  const k = Math.max(0, Math.min(1, level)) * NIGHT_DARKNESS;
  const r = Math.round(255 * (1 - k * 1.05));
  const g = Math.round(255 * (1 - k));
  const b = Math.round(255 * (1 - k * 0.7));
  return (Math.max(0, r) << 16) | (g << 8) | b;
}

/** Kecerahan lapisan lampu: mulai menyala saat senja. */
export function glowLevel(level: number): number {
  return Math.max(0, Math.min(1, (level - 0.25) / 0.45));
}
