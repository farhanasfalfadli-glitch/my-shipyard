import { produce } from 'immer';
import { describe, expect, it } from 'vitest';
import {
  ACHIEVEMENTS,
  CAREER_GOALS,
  MISSION_SLOTS,
  SANDBOX_STARTING_CASH_USD,
} from '../../data/goals';
import { LOCATIONS } from '../../data/locations';
import { LAND_BLOCK_BASE_COST_USD, LAND_COST_GROWTH, LAND_UNLOCK_LEVEL } from '../../data/map';
import { MAX_SHIPYARD_LEVEL } from '../../data/progression';
import { RESEARCH } from '../../data/research';
import { applyAction } from '../actions';
import { buildBlocker, landBlocker, landCost } from '../construction';
import { payMonthlyTax, taxableIncome } from '../finance';
import {
  checkAchievements,
  checkCareer,
  currentCareerGoal,
  missionProgress,
  updateMissions,
} from '../goals';
import { locationBlocker, weatherFactor } from '../locations';
import { isBlockPurchasable, mapOf, placementError } from '../map';
import { createNewGame } from '../newGame';
import { addXp, deliveryXp, facilityUnlockLevel, levelForXp, xpForLevel } from '../progression';
import { isShipResearched, researchBlocker } from '../research';
import { researchBonus } from '../researchEffects';
import { migrate, parseSave, SAVE_FORMAT } from '../save';
import { bidBlocker } from '../tender';
import type { GameState } from '../types';
import { SHIPS } from '../../data/ships';
import { TENDER_LEVEL_LOOKAHEAD } from '../../data/tenders';
import { atLevel, firstTugboatTender, noEvents, run } from './helpers';

const fresh = (seed = 1) => noEvents(createNewGame(seed, 'M5'));
const withCash = (s: GameState, cash: number) =>
  produce(s, (d) => {
    d.company.cash = cash;
  });

describe('level & XP', () => {
  it('kurva XP naik monoton dan levelForXp kebalikan xpForLevel', () => {
    expect(xpForLevel(1)).toBe(0);
    for (let l = 2; l <= MAX_SHIPYARD_LEVEL; l++) {
      expect(xpForLevel(l)).toBeGreaterThan(xpForLevel(l - 1));
      expect(levelForXp(xpForLevel(l))).toBe(l);
      expect(levelForXp(xpForLevel(l) - 1)).toBe(l - 1);
    }
    expect(levelForXp(Number.MAX_SAFE_INTEGER)).toBe(MAX_SHIPYARD_LEVEL);
  });

  it('addXp menaikkan level dan mencatat log levelUp', () => {
    const s = produce(fresh(), (d) => {
      addXp(d, xpForLevel(3));
    });
    expect(s.progression.level).toBe(3);
    expect(s.log.some((e) => e.kind === 'levelUp')).toBe(true);
  });

  it('XP pengiriman sebanding nilai kontrak, bonus tepat waktu', () => {
    expect(deliveryXp(10_000_000, true)).toBeGreaterThan(deliveryXp(10_000_000, false));
    expect(deliveryXp(50_000_000, false)).toBeGreaterThan(deliveryXp(10_000_000, false));
    expect(deliveryXp(1, false)).toBeGreaterThan(0);
  });

  it('fasilitas terkunci sampai levelnya tercapai', () => {
    const s = fresh();
    expect(facilityUnlockLevel('crane200')).toBeGreaterThan(1);
    expect(buildBlocker(s, 'crane200')).toBe('locked');
    const built = applyAction(s, { type: 'build', kind: 'crane200', x: 34, y: 17, rotated: false });
    expect(built).toBe(s);
    expect(buildBlocker(atLevel(s, facilityUnlockLevel('crane200')), 'crane200')).toBeNull();
  });

  it('tender yang muncul dibatasi level galangan', () => {
    const s = run(fresh(), 180);
    const maxLevel = s.progression.level + TENDER_LEVEL_LOOKAHEAD;
    expect(s.tenders.length).toBeGreaterThan(0);
    expect(s.tenders.every((t) => SHIPS[t.shipType].unlockLevel <= maxLevel)).toBe(true);
  });
});

describe('lahan (blok 16×16)', () => {
  it('awal: dua baris blok dimiliki; bangun di luar lahan ditolak', () => {
    const s = atLevel(fresh(), 20);
    const map = mapOf(s, 'batam');
    expect(map.ownedBlocks).toEqual([0, 1, 2, 3, 4, 5]);
    expect(placementError(s, 'batam', 'warehouse', 10, 40, false)).toBe('land');
  });

  it('beli blok: butuh level, harus bersebelahan, harga naik', () => {
    const s0 = withCash(fresh(), 100_000_000);
    expect(landBlocker(s0, 'batam', 6)).toBe('level');
    const s = atLevel(s0, LAND_UNLOCK_LEVEL);
    expect(isBlockPurchasable(mapOf(s, 'batam'), 9)).toBe(false);
    expect(landBlocker(s, 'batam', 9)).toBe('notAdjacent');
    expect(landCost(mapOf(s, 'batam'))).toBe(LAND_BLOCK_BASE_COST_USD);

    const s1 = applyAction(s, { type: 'buyLand', block: 6 });
    expect(mapOf(s1, 'batam').ownedBlocks).toContain(6);
    expect(s1.company.cash).toBe(s.company.cash - LAND_BLOCK_BASE_COST_USD);
    expect(landCost(mapOf(s1, 'batam'))).toBe(
      Math.round(LAND_BLOCK_BASE_COST_USD * LAND_COST_GROWTH),
    );
    // Blok 9 kini bersebelahan dengan 6.
    expect(landBlocker(s1, 'batam', 9)).toBeNull();
  });

  it('kas kurang → tidak bisa beli', () => {
    const s = withCash(atLevel(fresh(), LAND_UNLOCK_LEVEL), 1_000);
    expect(landBlocker(s, 'batam', 6)).toBe('cash');
    expect(applyAction(s, { type: 'buyLand', block: 6 })).toBe(s);
  });
});

describe('riset', () => {
  it('mulai riset memotong kas; hanya satu riset aktif', () => {
    const s0 = withCash(fresh(), 50_000_000);
    const r = RESEARCH.find((x) => x.id === 'cncCutting');
    if (!r) throw new Error('data');
    const s1 = applyAction(s0, { type: 'startResearch', researchId: 'cncCutting' });
    expect(s1.research.active?.id).toBe('cncCutting');
    expect(s1.company.cash).toBe(s0.company.cash - r.costUsd);
    expect(researchBlocker(s1, 'erp')).toBe('busy');
    expect(applyAction(s1, { type: 'startResearch', researchId: 'erp' })).toBe(s1);
  });

  it('prasyarat wajib selesai dulu', () => {
    const s = withCash(fresh(), 50_000_000);
    expect(researchBlocker(s, 'robotWelding')).toBe('requires');
    expect(researchBlocker(s, 'nope')).toBe('unknown');
  });

  it('riset selesai sesuai kecepatan R&D lalu efeknya berlaku', () => {
    const s0 = withCash(fresh(), 50_000_000);
    expect(researchBonus(s0, 'materialUse')).toBe(0);
    let s = applyAction(s0, { type: 'startResearch', researchId: 'cncCutting' });
    s = run(s, 200);
    expect(s.research.done).toContain('cncCutting');
    expect(s.research.active).toBeNull();
    expect(researchBonus(s, 'materialUse')).toBeCloseTo(-0.04);
    expect(s.log.some((e) => e.kind === 'researchDone')).toBe(true);
  });

  it('kapal LNG butuh riset LNG containment', () => {
    const s = atLevel(fresh(), 20);
    expect(isShipResearched(s, 'lngCarrier')).toBe(false);
    const lng = { ...firstTugboatTender(s), shipType: 'lngCarrier' as const };
    expect(bidBlocker(s, lng)).toBe('research');
    const done = produce(s, (d) => {
      d.research.done.push('lngContainment');
    });
    expect(isShipResearched(done, 'lngCarrier')).toBe(true);
  });
});

describe('lokasi', () => {
  it('buka lokasi: butuh level & kas; dapat peta, fasilitas dasar, pekerja', () => {
    const s0 = withCash(fresh(), 100_000_000);
    expect(locationBlocker(s0, 'batam')).toBe('owned');
    expect(locationBlocker(s0, 'surabaya')).toBe('level');
    const s = atLevel(s0, LOCATIONS.surabaya.unlockLevel);
    const s1 = applyAction(s, { type: 'openLocation', locationId: 'surabaya' });
    expect(s1.locations).toEqual(['batam', 'surabaya']);
    expect(s1.maps.surabaya).toBeDefined();
    expect(s1.facilities.filter((f) => f.locationId === 'surabaya').length).toBeGreaterThan(0);
    expect(s1.workforce.some((g) => g.locationId === 'surabaya' && g.count > 0)).toBe(true);
    expect(s1.company.cash).toBe(s.company.cash - LOCATIONS.surabaya.openCostUsd);
    // Galangan baru tetap berjalan tanpa error.
    expect(() => run(s1, 30)).not.toThrow();
  });

  it('kas kurang → tidak bisa buka', () => {
    const s = withCash(atLevel(fresh(), 20), 1_000);
    expect(locationBlocker(s, 'singapore')).toBe('cash');
  });

  it('lokasi rawan cuaca menaikkan peluang event cuaca', () => {
    const s = fresh();
    expect(weatherFactor(s)).toBeCloseTo(1);
    const worst = Object.values(LOCATIONS).reduce((m, l) => Math.max(m, l.weatherRisk), 0);
    const all = produce(s, (d) => {
      d.locations = ['batam', 'surabaya', 'singapore', 'busan', 'rotterdam', 'houston'];
    });
    expect(weatherFactor(all)).toBeCloseTo(worst / LOCATIONS.batam.weatherRisk);
  });

  it('bangun & rekrut di lokasi tertentu', () => {
    const s0 = withCash(atLevel(fresh(), 20), 200_000_000);
    const s = applyAction(s0, { type: 'openLocation', locationId: 'surabaya' });
    const before =
      s.workforce.find((g) => g.locationId === 'surabaya' && g.role === 'welder')?.count ?? 0;
    const hired = applyAction(s, {
      type: 'hire',
      role: 'welder',
      count: 5,
      locationId: 'surabaya',
    });
    expect(
      hired.workforce.find((g) => g.locationId === 'surabaya' && g.role === 'welder')?.count,
    ).toBe(before + 5);
    const built = applyAction(s, {
      type: 'build',
      kind: 'warehouse',
      x: 2,
      y: 17,
      rotated: false,
      locationId: 'surabaya',
    });
    expect(built.facilities.length).toBe(s.facilities.length + 1);
    expect(built.facilities.at(-1)?.locationId).toBe('surabaya');
  });
});

describe('pajak bulanan', () => {
  it('laba bulan lalu dikenai tarif HQ; rugi tidak dipajaki', () => {
    const s0 = fresh();
    const profit = produce(s0, (d) => {
      d.day = 31;
      d.ledger.push({ month: 0, category: 'contractPayment', amount: 1_000_000 });
    });
    const taxed = produce(profit, (d) => {
      payMonthlyTax(d);
    });
    const tax = Math.round(taxableIncome(profit, 0) * LOCATIONS.batam.taxRate);
    expect(tax).toBeGreaterThan(0);
    expect(taxed.company.cash).toBe(profit.company.cash - tax);

    const loss = produce(s0, (d) => {
      d.day = 31;
      d.ledger.push({ month: 0, category: 'wages', amount: -100_000_000 });
    });
    const untaxed = produce(loss, (d) => {
      payMonthlyTax(d);
    });
    expect(untaxed.company.cash).toBe(loss.company.cash);
  });

  it('pinjaman tidak dihitung sebagai laba kena pajak', () => {
    const s = produce(fresh(), (d) => {
      d.ledger.push({ month: 0, category: 'loan', amount: 5_000_000 });
    });
    expect(taxableIncome(s, 0)).toBe(taxableIncome(fresh(), 0));
  });
});

describe('misi, pencapaian, karier', () => {
  it('slot misi selalu terisi', () => {
    const s = fresh();
    expect(s.missions.filter((m) => m.span === 'short').length).toBe(MISSION_SLOTS.short);
    expect(s.missions.filter((m) => m.span === 'long').length).toBe(MISSION_SLOTS.long);
    const later = run(s, 120);
    expect(later.missions.length).toBe(MISSION_SLOTS.short + MISSION_SLOTS.long);
  });

  it('misi tercapai memberi XP & uang lalu diganti', () => {
    const s0 = fresh();
    const m = s0.missions.find((x) => x.kind !== 'noAccidents');
    if (!m) throw new Error('tidak ada misi');
    const s1 = produce(s0, (d) => {
      const stat = {
        deliverShips: 'newbuildsDelivered',
        deliverRepairs: 'repairsDelivered',
        winTenders: 'tendersWon',
        hireWorkers: 'workersHired',
        buildFacilities: 'facilitiesBuilt',
        earnRevenue: 'revenueUsd',
        onTimeDeliveries: 'onTimeDeliveries',
      } as const;
      d.stats[stat[m.kind as keyof typeof stat]] += m.target;
    });
    expect(missionProgress(s1, m).value).toBeGreaterThanOrEqual(m.target);
    const s2 = produce(s1, (d) => {
      updateMissions(d);
    });
    expect(s2.missions.some((x) => x.id === m.id)).toBe(false);
    expect(s2.progression.xp).toBe(s1.progression.xp + m.rewardXp);
    expect(s2.company.cash).toBe(s1.company.cash + m.rewardUsd);
    expect(s2.log.some((e) => e.kind === 'missionCompleted')).toBe(true);
  });

  it('misi kedaluwarsa gagal', () => {
    const s0 = fresh();
    const m = s0.missions.find((x) => x.kind !== 'noAccidents');
    if (!m) throw new Error('tidak ada misi');
    const s1 = produce(s0, (d) => {
      d.day = m.endDay;
      updateMissions(d);
    });
    expect(s1.missions.some((x) => x.id === m.id)).toBe(false);
    expect(s1.log.some((e) => e.kind === 'missionFailed')).toBe(true);
  });

  it('pencapaian diberikan sekali beserta hadiahnya', () => {
    const s0 = produce(fresh(), (d) => {
      d.stats.newbuildsDelivered = 1;
    });
    const first = ACHIEVEMENTS.find((a) => a.id === 'firstShip');
    if (!first) throw new Error('data');
    const s1 = produce(s0, (d) => {
      checkAchievements(d);
    });
    expect(s1.achievements).toContain('firstShip');
    expect(s1.progression.xp).toBeGreaterThanOrEqual(s0.progression.xp + first.rewardXp);
    const s2 = produce(s1, (d) => {
      checkAchievements(d);
    });
    expect(s2.achievements.filter((a) => a === 'firstShip').length).toBe(1);
  });

  it('karier: target berurutan; semua selesai → menang', () => {
    const s0 = fresh();
    expect(currentCareerGoal(s0)?.id).toBe(CAREER_GOALS[0]?.id);
    const s1 = produce(s0, (d) => {
      d.stats.newbuildsDelivered = 1;
      checkCareer(d);
    });
    expect(s1.careerDone).toEqual(['firstShip']);
    expect(currentCareerGoal(s1)?.id).toBe('level5');

    const done = produce(s0, (d) => {
      d.careerDone = CAREER_GOALS.slice(0, -1).map((g) => g.id);
      d.company.cash = 2_000_000_000;
      checkCareer(d);
    });
    expect(done.victoryDay).toBe(done.day);
    expect(done.log.some((e) => e.kind === 'careerWon')).toBe(true);
  });

  it('sandbox: kas besar, tanpa target karier, tidak bangkrut', () => {
    const s = noEvents(createNewGame(1, 'Bebas', 'sandbox'));
    expect(s.company.cash).toBe(SANDBOX_STARTING_CASH_USD);
    expect(currentCareerGoal(s)).toBeNull();
    const broke = run(withCash(s, -1_000_000_000), 90);
    expect(broke.gameOver).toBeNull();
  });

  it('karier: kas negatif lama → bangkrut', () => {
    const broke = run(withCash(fresh(), -1_000_000_000), 90);
    expect(broke.gameOver).not.toBeNull();
  });
});

describe('save v3', () => {
  it('migrasi v2 → v3 menambah field M5', () => {
    const v3 = createNewGame(1, 'A');
    const m5Fields = new Set([
      'mode',
      'stats',
      'missions',
      'achievements',
      'careerDone',
      'victoryDay',
      'tutorialStep',
    ]);
    const v2 = {
      ...Object.fromEntries(Object.entries(v3).filter(([k]) => !m5Fields.has(k))),
      version: 2,
      maps: Object.fromEntries(
        Object.entries(v3.maps).map(([id, m]) => [
          id,
          { width: m.width, height: 32, landWidth: m.landWidth, gate: m.gate, roads: m.roads },
        ]),
      ),
      projects: [],
    };
    const parsed = parseSave(JSON.stringify({ format: SAVE_FORMAT, state: v2 }));
    if (!parsed.ok) throw new Error(parsed.error);
    const s = parsed.state;
    expect(s.mode).toBe('career');
    expect(mapOf(s, 'batam').height).toBe(64);
    expect(mapOf(s, 'batam').ownedBlocks).toEqual([0, 1, 2, 3, 4, 5]);
    expect(s.achievements).toEqual([]);
    expect(() => run(s, 30)).not.toThrow();
    expect(() => migrate(v2)).not.toThrow();
  });
});
