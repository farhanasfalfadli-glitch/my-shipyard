import { STARTING_LOCATION } from '../data/economy';
import type { Facility, FacilityKind, GameState, Project, ShipType } from '../engine';
import { blockCount, createNewGame } from '../engine';

/**
 * Galangan pamer untuk latar layar judul (gaya menu Cities: Skylines / Anno: dunia game hidup
 * di belakang menu). Murni visual: state dibuat sekali, tidak pernah di-tick atau disimpan.
 */

type Spot = readonly [kind: FacilityKind, x: number, y: number, level?: number];

/** Tata letak 44×32 petak lahan; semua gedung menempel jalan (lihat test). */
export const SHOWCASE_LAYOUT: readonly Spot[] = [
  // Barat laut: kantor & taman di antara jalan y=7 dan y=16.
  ['procurementOffice', 1, 4, 2],
  ['ppcOffice', 5, 4, 2],
  ['qcLab', 9, 5],
  ['canteen', 13, 5],
  ['clinic', 17, 5],
  ['hsePost', 20, 5],
  ['park', 1, 8],
  ['fountain', 4, 8],
  ['anchorStatue', 7, 8],
  ['flagpole', 10, 8],
  ['signboard', 12, 8],
  ['estimatingOffice', 15, 8, 2],
  ['legalOffice', 20, 8],
  ['headOffice', 1, 13, 3],
  ['commercialOffice', 5, 13, 2],
  ['designOffice', 9, 13, 3],
  ['financeOffice', 13, 13, 2],
  ['hrdOffice', 17, 13],
  ['serverRoom', 20, 14],
  // Timur laut: gudang, bengkel, slipway.
  ['warehouse', 23, 3],
  ['crane200', 27, 4],
  ['slipwayM', 30, 2],
  ['cuttingWeldingShop', 23, 8, 2],
  ['crane50', 30, 8],
  ['paintShop', 23, 12],
  ['crane200', 30, 13],
  ['slipwayS', 34, 12],
  // Tenggara: dry dock.
  ['electricalShop', 23, 17],
  ['crane200', 27, 17],
  ['drydockM', 30, 17],
  ['crane50', 23, 25],
  ['crane50', 23, 28],
  ['drydockL', 26, 24],
  // Barat daya: bengkel & fasilitas pekerja.
  ['pipeShop', 1, 17],
  ['machineShop', 7, 17],
  ['paintShop', 12, 17],
  ['substation', 19, 17],
  ['canteen', 1, 22],
  ['clinic', 5, 22],
  ['hsePost', 8, 22],
  ['park', 11, 22],
  ['rndCenter', 14, 21],
  ['compressor', 19, 22],
  ['warehouse', 1, 25],
  ['park', 6, 25],
  ['fountain', 9, 25],
  ['flagpole', 12, 25],
  ['park', 14, 25],
  ['cuttingWeldingShop', 16, 25],
];

/** Kapal di tiap berth: progres 0–1 (6 tahap visual). */
const SHIPS: readonly [berth: FacilityKind, progress: number, ship: ShipType][] = [
  ['slipwayS', 0.3, 'tugboat'],
  ['slipwayM', 0.7, 'osv'],
  ['drydockM', 0.55, 'bulkCarrier'],
  ['drydockL', 0.97, 'tanker'],
];

/** Jalan: y=7 (x 0–33), y=16 (bawaan), y=24 (x 0–25), x=22 (y 0–31). */
function showcaseRoads(width: number, landWidth: number): number[] {
  const set = new Set<number>();
  for (let x = 0; x < landWidth; x++) set.add(16 * width + x);
  for (let x = 0; x <= 33; x++) set.add(7 * width + x);
  for (let x = 0; x <= 25; x++) set.add(24 * width + x);
  for (let y = 0; y < 32; y++) set.add(y * width + 22);
  return [...set].sort((a, b) => a - b);
}

export function showcaseState(): GameState {
  const base = createNewGame(20_270_101, 'My Shipyard', 'sandbox');
  const location = STARTING_LOCATION;
  const facilities: Facility[] = SHOWCASE_LAYOUT.map(([kind, x, y, level = 1], i) => ({
    id: `show-${String(i)}`,
    kind,
    locationId: location,
    level,
    x,
    y,
    rotated: false,
    constructionDaysLeft: 0,
    investedUsd: 0,
    downDays: 0,
  }));
  const template = (): Omit<Project, 'id' | 'berthId' | 'stageHoursDone' | 'shipType'> => ({
    kind: 'newbuild',
    locationId: location,
    ownerId: 'showcase',
    repairType: null,
    contractValueUsd: 0,
    paidUsd: 0,
    signedDay: 0,
    deadlineDay: 999,
    penaltyPerDayUsd: 0,
    penaltyPaidUsd: 0,
    totalHours: 1000,
    materials: { steel: 0, machinery: 0, electronics: 0, paint: 0 },
    stageIndex: 0,
    blocked: null,
    status: 'active',
    deliveredDay: null,
    lateNotified: false,
    variationRolled: true,
    variation: null,
  });
  const projects: Project[] = SHIPS.flatMap(([berth, progress, shipType], i) => {
    const f = facilities.find((x) => x.kind === berth);
    if (!f) return [];
    // stageIndex 0: progres = jam tahap ÷ total jam (lihat projectProgress).
    return [
      {
        ...template(),
        id: `show-ship-${String(i)}`,
        shipType,
        berthId: f.id,
        stageHoursDone: Math.round(progress * 1000),
      },
    ];
  });
  const map = base.maps[location];
  if (!map) return base;
  return {
    ...base,
    facilities,
    projects,
    // ±600 orang → ±200 sprite pekerja berlalu-lalang.
    workforce: base.workforce.map((g) => ({ ...g, count: g.count * 12 })),
    maps: {
      ...base.maps,
      [location]: {
        ...map,
        roads: showcaseRoads(map.width, map.landWidth),
        // Semua lahan terbeli: tidak ada petak terkunci gelap di latar.
        ownedBlocks: Array.from({ length: blockCount(map) }, (_, i) => i),
      },
    },
  };
}
