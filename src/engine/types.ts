import type { RngState } from './rng';

export type Region = 'asia' | 'europe' | 'americas';
export type LocationId = 'batam' | 'surabaya' | 'singapore' | 'busan' | 'rotterdam' | 'houston';
export type Role =
  | 'welder'
  | 'fitter'
  | 'electrician'
  | 'painter'
  | 'engineer'
  | 'projectManager'
  | 'qaqc'
  | 'hseOfficer';
export type Material = 'steel' | 'machinery' | 'electronics' | 'paint';

/** Jenis fasilitas fisik (brief §3.7). Gedung kantor departemen lain ditambah di M4. */
export type FacilityKind =
  | 'slipwayS'
  | 'slipwayM'
  | 'drydockM'
  | 'drydockL'
  | 'drydockXL'
  | 'cuttingWeldingShop'
  | 'crane50'
  | 'crane200'
  | 'warehouse'
  | 'headOffice';

export interface Facility {
  id: string;
  kind: FacilityKind;
  locationId: LocationId;
  level: number;
}

export interface WorkGroup {
  locationId: LocationId;
  role: Role;
  count: number;
  /** 1–5 */
  skill: number;
  /** 0–100 */
  morale: number;
}

export type LedgerCategory = 'wages' | 'facilities' | 'hiring' | 'severance';

/** Satu baris ledger = total satu kategori dalam satu bulan game (USD bilangan bulat, biaya bernilai negatif). */
export interface LedgerEntry {
  month: number;
  category: LedgerCategory;
  amount: number;
}

export type LogKind = 'gameStarted' | 'cashLow' | 'monthEnd' | 'hired' | 'fired' | 'renamed';

export interface GameEvent {
  day: number;
  kind: LogKind;
  /** Event penting membuat game otomatis pause. */
  important: boolean;
  /** Parameter berakhiran `Usd` adalah uang. */
  params: Record<string, string | number>;
}

export interface GameState {
  /** Versi skema save. */
  version: number;
  seed: number;
  rng: RngState;
  /** Hari sejak mulai (0 = 1 Januari tahun awal). */
  day: number;
  company: { name: string; cash: number; reputation: Record<Region, number> };
  /** Lokasi galangan milik pemain; elemen pertama = kantor pusat. */
  locations: LocationId[];
  facilities: Facility[];
  workforce: WorkGroup[];
  inventory: Record<Material, number>;
  market: { steelPrice: number };
  ledger: LedgerEntry[];
  log: GameEvent[];
  flags: { cashLowWarned: boolean };
  /** Counter untuk id unik yang deterministik. */
  nextId: number;
}

export type PlayerAction =
  | { type: 'hire'; role: Role; count: number }
  | { type: 'fire'; role: Role; count: number }
  | { type: 'renameCompany'; name: string };
