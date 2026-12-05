import type { LocationId, Region } from '../engine/types';

export interface LocationData {
  name: string;
  country: string;
  region: Region;
  /** Pengali gaji terhadap Batam. */
  wageMultiplier: number;
  productivity: number;
  taxRate: number;
  /** Peluang relatif cuaca buruk, 0–1. */
  weatherRisk: number;
  /** Level galangan yang membuka ekspansi ke lokasi ini (brief §3.8). */
  unlockLevel: number;
  /** Biaya membuka galangan (lahan + izin), USD. */
  openCostUsd: number;
}

/** Lokasi galangan (brief §3.8). Urutan = urutan ekspansi. */
export const LOCATIONS: Record<LocationId, LocationData> = {
  batam: {
    name: 'Batam',
    country: 'ID',
    region: 'asia',
    wageMultiplier: 1,
    productivity: 1,
    taxRate: 0.22,
    weatherRisk: 0.2,
    unlockLevel: 1,
    openCostUsd: 0,
  },
  surabaya: {
    name: 'Surabaya',
    country: 'ID',
    region: 'asia',
    wageMultiplier: 0.9,
    productivity: 0.95,
    taxRate: 0.22,
    weatherRisk: 0.2,
    unlockLevel: 4,
    openCostUsd: 15_000_000,
  },
  singapore: {
    name: 'Singapore',
    country: 'SG',
    region: 'asia',
    wageMultiplier: 3,
    productivity: 1.2,
    taxRate: 0.17,
    weatherRisk: 0.1,
    unlockLevel: 7,
    openCostUsd: 40_000_000,
  },
  busan: {
    name: 'Busan',
    country: 'KR',
    region: 'asia',
    wageMultiplier: 3.5,
    productivity: 1.4,
    taxRate: 0.24,
    weatherRisk: 0.25,
    unlockLevel: 10,
    openCostUsd: 60_000_000,
  },
  rotterdam: {
    name: 'Rotterdam',
    country: 'NL',
    region: 'europe',
    wageMultiplier: 5,
    productivity: 1.3,
    taxRate: 0.25,
    weatherRisk: 0.3,
    unlockLevel: 13,
    openCostUsd: 80_000_000,
  },
  houston: {
    name: 'Houston',
    country: 'US',
    region: 'americas',
    wageMultiplier: 4.5,
    productivity: 1.25,
    taxRate: 0.21,
    weatherRisk: 0.35,
    unlockLevel: 16,
    openCostUsd: 80_000_000,
  },
};

export const LOCATION_ORDER: readonly LocationId[] = [
  'batam',
  'surabaya',
  'singapore',
  'busan',
  'rotterdam',
  'houston',
];
/** Punya galangan di wilayah pemilik kapal → skor penawaran ×(1 + bonus) dan tender wilayah itu lebih sering. */
export const REGIONAL_PRESENCE_BID_BONUS = 0.15;
export const REGIONAL_PRESENCE_TENDER_WEIGHT = 1;
/** Pekerja awal lokasi baru (per peran produksi). */
export const NEW_LOCATION_WORKERS = 10;
/** Risiko cuaca acuan (Batam); event cuaca dikali risiko tertinggi ÷ acuan. */
export const WEATHER_RISK_REFERENCE = 0.2;
