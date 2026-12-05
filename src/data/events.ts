import type { Material, Region, Role, TimedModifierKey } from '../engine/types';

/** Efek pilihan event (deklaratif, diterapkan oleh engine/events.ts). Uang negatif = biaya. */
export type EventEffect =
  | { type: 'cash'; usd: number }
  | { type: 'cashPerWorker'; usd: number }
  | { type: 'reputation'; region: Region | 'all' | 'hq'; delta: number }
  | { type: 'morale'; delta: number }
  | { type: 'steelPrice'; factor: number }
  | { type: 'modifier'; key: TimedModifierKey; factor: number; days: number }
  | { type: 'berthDown'; days: number }
  | { type: 'strike'; days: number }
  | { type: 'loyalTender' }
  | { type: 'workers'; role: Role; count: number }
  | { type: 'inventory'; material: Material; quantity: number }
  | { type: 'inventoryLoss'; material: Material; fraction: number };

export interface EventCondition {
  minDay?: number;
  /** Ada proyek aktif. */
  activeProject?: boolean;
  /** Ada proyek yang sedang memakai dock/slipway. */
  berthInUse?: boolean;
  /** Rata-rata moral di bawah nilai ini. */
  maxMorale?: number;
  /** Hubungan terbaik dengan pemilik kapal minimal nilai ini. */
  minRelation?: number;
  /** Tanpa kecelakaan minimal N hari. */
  safeDays?: number;
  minCash?: number;
}

export type EventId =
  | 'stormSeason'
  | 'strikeThreat'
  | 'steelSpike'
  | 'classInspectionFailed'
  | 'loyalRepeatOrder'
  | 'craneAccident'
  | 'imoEmission'
  | 'cargoCrisis'
  | 'skilledWorkers'
  | 'vendorDiscount'
  | 'subsidy'
  | 'materialTheft'
  | 'workshopFire'
  | 'maritimeExpo'
  | 'heatwave'
  | 'safetyAward';

export interface EventData {
  id: EventId;
  /** Bobot dasar saat memilih event. */
  weight: number;
  /** Bobot dikali nilai departemen maintenance (kerusakan alat). */
  maintenanceRisk?: boolean;
  /** Bobot dikali risiko cuaca lokasi galangan. */
  weather?: boolean;
  condition: EventCondition;
  cooldownDays: number;
  /** 2–3 pilihan; pilihan terakhir dipakai otomatis bila tidak dijawab. */
  options: readonly (readonly EventEffect[])[];
}

/** Rata-rata satu event per N hari (setelah masa tenang awal). */
export const EVENT_DAILY_CHANCE = 1 / 40;
export const EVENT_GRACE_DAYS = 30;
/** Event yang tidak dijawab dalam N hari memakai pilihan terakhir. */
export const EVENT_AUTO_RESOLVE_DAYS = 14;

export const EVENTS: readonly EventData[] = [
  {
    id: 'stormSeason',
    weight: 3,
    weather: true,
    condition: { activeProject: true },
    cooldownDays: 180,
    options: [
      [
        { type: 'cash', usd: -150_000 },
        { type: 'modifier', key: 'production', factor: 0.85, days: 15 },
      ],
      [
        { type: 'modifier', key: 'production', factor: 0.7, days: 30 },
        { type: 'modifier', key: 'accident', factor: 1.5, days: 30 },
      ],
    ],
  },
  {
    id: 'strikeThreat',
    weight: 4,
    condition: { maxMorale: 50 },
    cooldownDays: 90,
    options: [
      [
        { type: 'cashPerWorker', usd: -150 },
        { type: 'morale', delta: 15 },
      ],
      [
        { type: 'strike', days: 5 },
        { type: 'morale', delta: -5 },
      ],
    ],
  },
  {
    id: 'steelSpike',
    weight: 2,
    condition: { minDay: 60 },
    cooldownDays: 240,
    options: [
      [{ type: 'steelPrice', factor: 1.25 }],
      [
        { type: 'cash', usd: -100_000 },
        { type: 'steelPrice', factor: 1.1 },
      ],
    ],
  },
  {
    id: 'classInspectionFailed',
    weight: 2,
    condition: { activeProject: true },
    cooldownDays: 120,
    options: [
      [
        { type: 'cash', usd: -200_000 },
        { type: 'modifier', key: 'production', factor: 0.9, days: 20 },
      ],
      [{ type: 'reputation', region: 'hq', delta: -3 }],
    ],
  },
  {
    id: 'loyalRepeatOrder',
    weight: 3,
    condition: { minRelation: 60 },
    cooldownDays: 120,
    options: [[{ type: 'loyalTender' }], []],
  },
  {
    id: 'craneAccident',
    weight: 2,
    maintenanceRisk: true,
    condition: { berthInUse: true },
    cooldownDays: 90,
    options: [
      [
        { type: 'cash', usd: -100_000 },
        { type: 'berthDown', days: 3 },
        { type: 'reputation', region: 'all', delta: -1 },
      ],
      [
        { type: 'cash', usd: -30_000 },
        { type: 'berthDown', days: 7 },
        { type: 'reputation', region: 'all', delta: -3 },
      ],
    ],
  },
  {
    id: 'imoEmission',
    weight: 1,
    condition: { minDay: 365 },
    cooldownDays: 730,
    options: [
      [
        { type: 'cash', usd: -500_000 },
        { type: 'modifier', key: 'tenderPrice', factor: 1.1, days: 180 },
      ],
      [{ type: 'modifier', key: 'tenderCount', factor: 0.85, days: 90 }],
    ],
  },
  {
    id: 'cargoCrisis',
    weight: 1,
    condition: { minDay: 180 },
    cooldownDays: 540,
    options: [
      [
        { type: 'modifier', key: 'tenderPrice', factor: 0.85, days: 120 },
        { type: 'cash', usd: -250_000 },
        { type: 'modifier', key: 'tenderCount', factor: 1.2, days: 120 },
      ],
      [
        { type: 'modifier', key: 'tenderPrice', factor: 0.85, days: 120 },
        { type: 'modifier', key: 'tenderCount', factor: 0.8, days: 120 },
      ],
    ],
  },
  {
    id: 'skilledWorkers',
    weight: 2,
    condition: {},
    cooldownDays: 120,
    options: [
      [
        { type: 'workers', role: 'welder', count: 10 },
        { type: 'cash', usd: -5_000 },
      ],
      [],
    ],
  },
  {
    id: 'vendorDiscount',
    weight: 2,
    condition: { minCash: 500_000 },
    cooldownDays: 120,
    options: [
      [
        { type: 'inventory', material: 'steel', quantity: 200 },
        { type: 'cash', usd: -120_000 },
      ],
      [],
    ],
  },
  {
    id: 'subsidy',
    weight: 1,
    condition: { minDay: 180 },
    cooldownDays: 365,
    options: [
      [
        { type: 'cash', usd: 300_000 },
        { type: 'reputation', region: 'hq', delta: 1 },
      ],
      [],
    ],
  },
  {
    id: 'materialTheft',
    weight: 2,
    condition: { minDay: 60 },
    cooldownDays: 150,
    options: [
      [{ type: 'cash', usd: -80_000 }],
      [{ type: 'inventoryLoss', material: 'steel', fraction: 0.15 }],
    ],
  },
  {
    id: 'workshopFire',
    weight: 1,
    maintenanceRisk: true,
    condition: { activeProject: true },
    cooldownDays: 240,
    options: [
      [
        { type: 'cash', usd: -150_000 },
        { type: 'modifier', key: 'production', factor: 0.9, days: 10 },
      ],
      [
        { type: 'cash', usd: -50_000 },
        { type: 'modifier', key: 'production', factor: 0.75, days: 20 },
      ],
    ],
  },
  {
    id: 'maritimeExpo',
    weight: 2,
    condition: { minCash: 300_000 },
    cooldownDays: 365,
    options: [
      [
        { type: 'cash', usd: -150_000 },
        { type: 'reputation', region: 'all', delta: 3 },
        { type: 'modifier', key: 'tenderCount', factor: 1.15, days: 60 },
      ],
      [],
    ],
  },
  {
    id: 'heatwave',
    weight: 2,
    weather: true,
    condition: { activeProject: true },
    cooldownDays: 180,
    options: [
      [
        { type: 'modifier', key: 'production', factor: 0.9, days: 20 },
        { type: 'morale', delta: 5 },
      ],
      [
        { type: 'modifier', key: 'accident', factor: 1.5, days: 20 },
        { type: 'morale', delta: -10 },
      ],
    ],
  },
  {
    id: 'safetyAward',
    weight: 1,
    condition: { safeDays: 180, activeProject: true },
    cooldownDays: 365,
    options: [
      [
        { type: 'reputation', region: 'all', delta: 2 },
        { type: 'morale', delta: 5 },
      ],
      [{ type: 'cash', usd: 50_000 }],
    ],
  },
];
