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
}

/** Lokasi galangan (brief §3.8). Ekspansi dibuka di M5. */
export const LOCATIONS: Record<LocationId, LocationData> = {
  batam: {
    name: 'Batam',
    country: 'ID',
    region: 'asia',
    wageMultiplier: 1,
    productivity: 1,
    taxRate: 0.22,
    weatherRisk: 0.2,
  },
  surabaya: {
    name: 'Surabaya',
    country: 'ID',
    region: 'asia',
    wageMultiplier: 0.9,
    productivity: 0.95,
    taxRate: 0.22,
    weatherRisk: 0.2,
  },
  singapore: {
    name: 'Singapore',
    country: 'SG',
    region: 'asia',
    wageMultiplier: 3,
    productivity: 1.2,
    taxRate: 0.17,
    weatherRisk: 0.1,
  },
  busan: {
    name: 'Busan',
    country: 'KR',
    region: 'asia',
    wageMultiplier: 3.5,
    productivity: 1.4,
    taxRate: 0.24,
    weatherRisk: 0.25,
  },
  rotterdam: {
    name: 'Rotterdam',
    country: 'NL',
    region: 'europe',
    wageMultiplier: 5,
    productivity: 1.3,
    taxRate: 0.25,
    weatherRisk: 0.3,
  },
  houston: {
    name: 'Houston',
    country: 'US',
    region: 'americas',
    wageMultiplier: 4.5,
    productivity: 1.25,
    taxRate: 0.21,
    weatherRisk: 0.35,
  },
};
