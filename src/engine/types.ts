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
  | 'headOffice'
  | 'substation'
  | 'compressor'
  | 'hsePost'
  | 'clinic'
  | 'canteen'
  | 'park'
  // Gedung departemen (M4).
  | 'commercialOffice'
  | 'estimatingOffice'
  | 'designOffice'
  | 'ppcOffice'
  | 'procurementOffice'
  | 'pipeShop'
  | 'electricalShop'
  | 'paintShop'
  | 'machineShop'
  | 'qcLab'
  | 'hrdOffice'
  | 'financeOffice'
  | 'legalOffice'
  | 'serverRoom'
  | 'rndCenter'
  // Dekorasi (M5).
  | 'fence'
  | 'flagpole'
  | 'signboard'
  | 'anchorStatue'
  | 'fountain';

/** 22 departemen galangan (brief §3.2). */
export type DepartmentId =
  | 'ceo'
  | 'marketing'
  | 'estimating'
  | 'engineering'
  | 'ppc'
  | 'procurement'
  | 'logistics'
  | 'hull'
  | 'outfitting'
  | 'electrical'
  | 'painting'
  | 'docking'
  | 'repairWorkshop'
  | 'qaqc'
  | 'hse'
  | 'maintenance'
  | 'hrd'
  | 'finance'
  | 'legal'
  | 'it'
  | 'rnd'
  | 'generalAffairs';

/** Kebijakan direksi (brief §3.2 CEO Office). */
export type Focus = 'balanced' | 'cost' | 'quality' | 'speed';

export type TraitId =
  | 'frugal'
  | 'perfectionist'
  | 'driven'
  | 'caring'
  | 'safetyFirst'
  | 'negotiator'
  | 'veteran'
  | 'rainmaker';

/** Kepala departemen fiktif. */
export interface DepartmentHead {
  id: string;
  name: string;
  trait: TraitId;
  salaryUsd: number;
}

export interface Loan {
  id: string;
  /** 0 = bunga terendah. */
  tier: number;
  principalUsd: number;
  /** Bunga per tahun saat diambil (sudah termasuk efek departemen keuangan). */
  ratePerYear: number;
  takenDay: number;
}

/** Kontrak harga tetap baja (hedging). */
export interface Hedge {
  id: string;
  tons: number;
  priceUsd: number;
  expiresDay: number;
}

/** Pengali sementara dari event (mis. badai: produksi ×0,7 selama 30 hari). */
export type TimedModifierKey =
  'production' | 'tenderCount' | 'tenderPrice' | 'materialPrice' | 'accident';

export interface TimedModifier {
  key: TimedModifierKey;
  factor: number;
  daysLeft: number;
  source: string;
}

/** Jenis jangkauan utilitas/fasilitas (brief §3.1). */
export type CoverageType = 'power' | 'air' | 'hse' | 'health' | 'food' | 'leisure';

/** Gedung yang ditempatkan di peta galangan. */
export interface Facility {
  id: string;
  kind: FacilityKind;
  locationId: LocationId;
  level: number;
  /** Petak kiri-atas footprint. */
  x: number;
  y: number;
  /** Diputar 90°: lebar & tinggi footprint ditukar. */
  rotated: boolean;
  /** > 0 = sedang dibangun/di-upgrade, belum beroperasi. */
  constructionDaysLeft: number;
  /** Total biaya bangun + upgrade (dasar refund jual). */
  investedUsd: number;
  /** > 0 = berhenti karena kecelakaan/kerusakan. */
  downDays: number;
}

export interface YardMap {
  width: number;
  height: number;
  /** Kolom x >= landWidth adalah laut. */
  landWidth: number;
  /** Petak gerbang (jalan masuk) — awal jaringan jalan. */
  gate: { x: number; y: number };
  /** Indeks petak jalan (y × width + x), terurut naik. */
  roads: number[];
  /** Blok lahan 16×16 yang sudah dimiliki (indeks = by × kolomBlok + bx), terurut naik. */
  ownedBlocks: number[];
}

export interface WorkGroup {
  locationId: LocationId;
  role: Role;
  count: number;
  /** 1–5 */
  skill: number;
  /** 0–100 */
  morale: number;
  /** Progres pelatihan menuju skill berikutnya (0–1). */
  training: number;
}

export type LedgerCategory =
  | 'wages'
  | 'facilities'
  | 'hiring'
  | 'severance'
  | 'contractPayment'
  | 'materials'
  | 'penalty'
  | 'construction'
  | 'sale'
  | 'interest'
  | 'loan'
  | 'event'
  | 'research'
  | 'tax'
  | 'expansion'
  | 'reward';

/** Satu baris ledger = total satu kategori dalam satu bulan game (USD bilangan bulat, biaya bernilai negatif). */
export interface LedgerEntry {
  month: number;
  category: LedgerCategory;
  amount: number;
}

export type LogKind =
  | 'gameStarted'
  | 'cashLow'
  | 'monthEnd'
  | 'hired'
  | 'fired'
  | 'renamed'
  | 'tenderWon'
  | 'tenderLost'
  | 'stageCompleted'
  | 'projectDelivered'
  | 'projectLate'
  | 'materialShortage'
  | 'berthWaiting'
  | 'materialOrdered'
  | 'materialArrived'
  | 'variationOffered'
  | 'variationAccepted'
  | 'variationDeclined'
  | 'constructionDone'
  | 'facilitySold'
  | 'accident'
  | 'strike'
  | 'strikeEnded'
  | 'skillUp'
  | 'defect'
  | 'eventOccurred'
  | 'eventResolved'
  | 'loanTaken'
  | 'loanRepaid'
  | 'hedgeBought'
  | 'headHired'
  | 'headLeft'
  | 'cashNegative'
  | 'bankrupt'
  | 'levelUp'
  | 'landBought'
  | 'missionCompleted'
  | 'missionFailed'
  | 'achievement'
  | 'researchStarted'
  | 'researchDone'
  | 'locationOpened'
  | 'taxPaid'
  | 'careerGoal'
  | 'careerWon';

export type ShipType =
  | 'tugboat'
  | 'crewBoat'
  | 'osv'
  | 'generalCargo'
  | 'tanker'
  | 'bulkCarrier'
  | 'container'
  | 'lngCarrier';
export type RepairType = 'docking' | 'engineOverhaul' | 'collision' | 'classSurvey';
export type ContractKind = 'newbuild' | 'repair';
export type StageId =
  'steelCutting' | 'keelLaying' | 'launching' | 'outfitting' | 'seaTrial' | 'repairWork';

export interface Bid {
  priceUsd: number;
  durationDays: number;
}

export interface CompetitorBid {
  competitorId: string;
  /** Harga tawaran pesaing ÷ harga acuan. */
  priceRatio: number;
}

export interface Tender {
  id: string;
  kind: ContractKind;
  ownerId: string;
  shipType: ShipType;
  repairType: RepairType | null;
  referencePriceUsd: number;
  durationDays: number;
  penaltyPerDayUsd: number;
  postedDay: number;
  /** Hari tender ditutup dan pemenang diumumkan. */
  expiresDay: number;
  /** Reputasi minimum di wilayah pemilik kapal. */
  minReputation: number;
  /** Tersembunyi dari pemain kecuali lewat estimasi peluang menang. */
  competitorBids: CompetitorBid[];
  bid: Bid | null;
}

export interface Variation {
  extraHours: number;
  priceUsd: number;
  status: 'offered' | 'accepted' | 'declined';
}

export interface Project {
  id: string;
  kind: ContractKind;
  /** Lokasi galangan yang mengerjakan proyek ini. */
  locationId: LocationId;
  ownerId: string;
  shipType: ShipType;
  repairType: RepairType | null;
  contractValueUsd: number;
  paidUsd: number;
  signedDay: number;
  deadlineDay: number;
  penaltyPerDayUsd: number;
  penaltyPaidUsd: number;
  /** Total jam-orang (bisa naik karena variation order). */
  totalHours: number;
  /** Total material kontrak; dibagi per tahap lewat data/contracts. */
  materials: Record<Material, number>;
  stageIndex: number;
  stageHoursDone: number;
  /** Id fasilitas slipway/dock yang sedang dipakai. */
  berthId: string | null;
  blocked: 'berth' | 'material' | null;
  status: 'active' | 'delivered';
  deliveredDay: number | null;
  lateNotified: boolean;
  variationRolled: boolean;
  variation: Variation | null;
}

export interface MaterialOrder {
  id: string;
  material: Material;
  quantity: number;
  arrivalDay: number;
}

export interface GameEvent {
  day: number;
  kind: LogKind;
  /** Event penting membuat game otomatis pause. */
  important: boolean;
  /** Parameter berakhiran `Usd` adalah uang. */
  params: Record<string, string | number>;
}

/** Statistik kumulatif perusahaan (dasar misi & pencapaian). */
export interface CompanyStats {
  newbuildsDelivered: number;
  repairsDelivered: number;
  onTimeDeliveries: number;
  tendersWon: number;
  workersHired: number;
  facilitiesBuilt: number;
  accidents: number;
  /** Total pembayaran kontrak diterima (USD). */
  revenueUsd: number;
  shipsDelivered: Partial<Record<ShipType, number>>;
}

export type MissionKind =
  | 'deliverShips'
  | 'deliverRepairs'
  | 'winTenders'
  | 'hireWorkers'
  | 'buildFacilities'
  | 'earnRevenue'
  | 'onTimeDeliveries'
  | 'noAccidents';

export interface Mission {
  id: string;
  /** Singkat = 30 hari, besar = 90 hari. */
  span: 'short' | 'long';
  kind: MissionKind;
  target: number;
  /** Nilai statistik saat misi dimulai. */
  baseline: number;
  startDay: number;
  endDay: number;
  rewardXp: number;
  rewardUsd: number;
}

export type GameMode = 'career' | 'sandbox';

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
  market: {
    steelPrice: number;
    /** Harga baja akhir tiap bulan, maks. 24. */ steelHistory: number[];
  };
  maps: Partial<Record<LocationId, YardMap>>;
  research: { done: string[]; active: { id: string; daysLeft: number } | null };
  materialOrders: MaterialOrder[];
  tenders: Tender[];
  projects: Project[];
  /** Hubungan dengan pemilik kapal (0–100), kunci = id pemilik. */
  ownerRelations: Record<string, number>;
  /** Statistik pesaing AI. */
  competitors: { id: string; wins: number }[];
  /** Level galangan & XP (diisi penuh di M5). */
  progression: { level: number; xp: number };
  ledger: LedgerEntry[];
  log: GameEvent[];
  flags: { cashLowWarned: boolean };
  /** Counter untuk id unik yang deterministik. */
  nextId: number;
  // ---------------------------------------------------------------- M4
  policy: { overtime: boolean; focus: Focus };
  heads: Partial<Record<DepartmentId, DepartmentHead>>;
  /** Kandidat kepala departemen (diperbarui tiap bulan). */
  headCandidates: DepartmentHead[];
  loans: Loan[];
  hedges: Hedge[];
  /** Event yang menunggu jawaban pemain. */
  pendingEvent: { id: string; day: number } | null;
  /** Hari paling awal event boleh muncul lagi. */
  eventCooldowns: Record<string, number>;
  modifiers: TimedModifier[];
  strikeDaysLeft: number;
  lastAccidentDay: number | null;
  /** Hari berturut-turut dengan kas negatif (bangkrut di 60). */
  negativeCashDays: number;
  gameOver: { day: number; reason: 'bankrupt' } | null;
  // ---------------------------------------------------------------- M5
  mode: GameMode;
  stats: CompanyStats;
  missions: Mission[];
  /** Id pencapaian yang sudah didapat. */
  achievements: string[];
  /** Id target karier yang sudah tercapai (urut). */
  careerDone: string[];
  /** Hari semua target karier tercapai (game tetap bisa dilanjutkan). */
  victoryDay: number | null;
  /** Langkah tutorial berikutnya (0–6); -1 = selesai/dilewati. */
  tutorialStep: number;
}

export type PlayerAction =
  | { type: 'hire'; role: Role; count: number; locationId?: LocationId }
  | { type: 'fire'; role: Role; count: number; locationId?: LocationId }
  | { type: 'renameCompany'; name: string }
  | { type: 'bid'; tenderId: string; priceUsd: number; durationDays: number }
  | { type: 'withdrawBid'; tenderId: string }
  | { type: 'orderMaterial'; material: Material; quantity: number }
  | { type: 'answerVariation'; projectId: string; accept: boolean }
  | {
      type: 'build';
      kind: FacilityKind;
      x: number;
      y: number;
      rotated: boolean;
      locationId?: LocationId;
    }
  | { type: 'buildRoad'; tiles: { x: number; y: number }[]; locationId?: LocationId }
  | { type: 'removeRoad'; x: number; y: number; locationId?: LocationId }
  | { type: 'buyLand'; block: number; locationId?: LocationId }
  | { type: 'startResearch'; researchId: string }
  | { type: 'openLocation'; locationId: LocationId }
  | { type: 'setTutorial'; step: number }
  | { type: 'moveFacility'; facilityId: string; x: number; y: number; rotated: boolean }
  | { type: 'sellFacility'; facilityId: string }
  | { type: 'upgradeFacility'; facilityId: string }
  | { type: 'setPolicy'; overtime?: boolean; focus?: Focus }
  | { type: 'hireHead'; candidateId: string; departmentId: DepartmentId }
  | { type: 'fireHead'; departmentId: DepartmentId }
  | { type: 'takeLoan'; tier: number; amountUsd: number }
  | { type: 'repayLoan'; loanId: string; amountUsd: number }
  | { type: 'buyHedge'; tons: number; days: number }
  | { type: 'answerEvent'; optionIndex: number };
