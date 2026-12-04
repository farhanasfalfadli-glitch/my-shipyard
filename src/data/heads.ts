import type { TraitId } from '../engine/types';

/** Kepala departemen fiktif (brief §3.2). Semua nama karangan. */
export const HEAD_FIRST_NAMES: readonly string[] = [
  'Arif',
  'Sari',
  'Budi',
  'Maya',
  'Hendra',
  'Lina',
  'Kenji',
  'Mei',
  'Jonas',
  'Elena',
  'Carlos',
  'Aisha',
  'Tomas',
  'Nadia',
  'Rizal',
  'Yuna',
  'Pieter',
  'Grace',
  'Omar',
  'Dewi',
];
export const HEAD_LAST_NAMES: readonly string[] = [
  'Wiratama',
  'Halim',
  'Santoso',
  'Nakamura',
  'Lindqvist',
  'Moreau',
  'Okafor',
  'Haryanto',
  'Park',
  'Vermeer',
  'Castillo',
  'Rahman',
  'Kusuma',
  'Brandt',
  'Tanaka',
  'Siregar',
];

/** Efek sifat (pengali/penambah global). */
export interface TraitEffect {
  /** Tambahan kecepatan produksi, mis. 0,05 = +5%. */
  production?: number;
  /** Tambahan harga material, mis. −0,05. */
  materialPrice?: number;
  /** Tambahan relatif peluang cacat, mis. −0,1 = cacat −10%. */
  defect?: number;
  /** Tambahan relatif risiko kecelakaan. */
  accident?: number;
  /** Tambahan target moral (poin). */
  morale?: number;
  /** Tambahan relatif jumlah tender. */
  tenderCount?: number;
}

export const TRAITS: Record<TraitId, TraitEffect> = {
  frugal: { materialPrice: -0.05 },
  perfectionist: { defect: -0.1, production: -0.05 },
  driven: { production: 0.05, morale: -3 },
  caring: { morale: 5 },
  safetyFirst: { accident: -0.2 },
  negotiator: { materialPrice: -0.03, tenderCount: 0.05 },
  veteran: { production: 0.03 },
  rainmaker: { tenderCount: 0.15 },
};

export const TRAIT_ORDER: readonly TraitId[] = [
  'frugal',
  'perfectionist',
  'driven',
  'caring',
  'safetyFirst',
  'negotiator',
  'veteran',
  'rainmaker',
];

export const HEAD_CANDIDATES = 3;
export const HEAD_SALARY_MIN_USD = 300;
export const HEAD_SALARY_MAX_USD = 800;
