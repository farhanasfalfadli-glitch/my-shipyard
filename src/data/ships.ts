import type { FacilityKind, Material, ShipType } from '../engine/types';

export interface ShipData {
  /** Durasi build acuan (hari) — brief §3.4. */
  buildDays: number;
  referencePriceUsd: number;
  /** Fasilitas minimum (slipway/dock) — brief §3.4. */
  requiredBerth: FacilityKind;
  /** Level galangan yang membuka jenis kapal ini. */
  unlockLevel: number;
  /** Reputasi minimum di wilayah pemilik untuk menawar. */
  minReputation: number;
  /** Jam-orang produksi total untuk New Building. */
  manHours: number;
  /** Material total untuk New Building (baja dalam ton, lainnya dalam unit paket). */
  materials: Record<Material, number>;
  /** Label ukuran tipikal (proper noun/unit, tidak diterjemahkan). */
  sizeLabel: string;
}

export const SHIP_ORDER: readonly ShipType[] = [
  'tugboat',
  'crewBoat',
  'osv',
  'generalCargo',
  'tanker',
  'bulkCarrier',
  'container',
  'lngCarrier',
];

export const SHIPS: Record<ShipType, ShipData> = {
  tugboat: {
    buildDays: 90,
    referencePriceUsd: 4_000_000,
    requiredBerth: 'slipwayS',
    unlockLevel: 1,
    minReputation: 0,
    manHours: 28_000,
    materials: { steel: 400, machinery: 20, electronics: 15, paint: 20 },
    sizeLabel: '32 m',
  },
  crewBoat: {
    buildDays: 120,
    referencePriceUsd: 8_000_000,
    requiredBerth: 'slipwayS',
    unlockLevel: 1,
    minReputation: 0,
    manHours: 45_000,
    materials: { steel: 600, machinery: 40, electronics: 30, paint: 30 },
    sizeLabel: '40 m',
  },
  osv: {
    buildDays: 180,
    referencePriceUsd: 25_000_000,
    requiredBerth: 'slipwayM',
    unlockLevel: 2,
    minReputation: 10,
    manHours: 120_000,
    materials: { steel: 2_500, machinery: 120, electronics: 80, paint: 80 },
    sizeLabel: '80 m',
  },
  generalCargo: {
    buildDays: 240,
    referencePriceUsd: 35_000_000,
    requiredBerth: 'drydockM',
    unlockLevel: 4,
    minReputation: 20,
    manHours: 200_000,
    materials: { steel: 5_000, machinery: 150, electronics: 80, paint: 150 },
    sizeLabel: '8,000 DWT',
  },
  tanker: {
    buildDays: 300,
    referencePriceUsd: 45_000_000,
    requiredBerth: 'drydockL',
    unlockLevel: 6,
    minReputation: 30,
    manHours: 320_000,
    materials: { steel: 9_000, machinery: 200, electronics: 120, paint: 250 },
    sizeLabel: '50,000 DWT',
  },
  bulkCarrier: {
    buildDays: 330,
    referencePriceUsd: 30_000_000,
    requiredBerth: 'drydockL',
    unlockLevel: 6,
    minReputation: 30,
    manHours: 300_000,
    materials: { steel: 10_000, machinery: 160, electronics: 80, paint: 250 },
    sizeLabel: '60,000 DWT',
  },
  container: {
    buildDays: 360,
    referencePriceUsd: 40_000_000,
    requiredBerth: 'drydockL',
    unlockLevel: 8,
    minReputation: 40,
    manHours: 380_000,
    materials: { steel: 9_000, machinery: 220, electronics: 150, paint: 250 },
    sizeLabel: '1,700 TEU',
  },
  lngCarrier: {
    buildDays: 540,
    referencePriceUsd: 200_000_000,
    requiredBerth: 'drydockXL',
    unlockLevel: 10,
    minReputation: 55,
    manHours: 1_200_000,
    materials: { steel: 25_000, machinery: 800, electronics: 600, paint: 600 },
    sizeLabel: '174,000 m³',
  },
};
