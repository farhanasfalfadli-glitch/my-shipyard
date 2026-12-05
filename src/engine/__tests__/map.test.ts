import { produce } from 'immer';
import { workforceFactor } from '../workforce';
import { describe, expect, it } from 'vitest';
import { FACILITIES } from '../../data/facilities';
import { COVERAGE_EFFICIENCY, ROAD_COST_USD, SELL_REFUND_FRACTION } from '../../data/map';
import { applyAction } from '../actions';
import { upgradeBlocker, upgradeCost } from '../construction';
import { dailyCosts } from '../finance';
import {
  connectedRoads,
  coverageTiles,
  facilityEfficiency,
  isConnected,
  mapOf,
  placementError,
  tileIndex,
  yardProductionMultiplier,
} from '../map';
import { createNewGame } from '../newGame';
import { productionHoursPerDay, startProject } from '../production';
import { tick } from '../tick';
import type { GameState } from '../types';
import { atLevel, run } from './helpers';

const fresh = () => atLevel(createNewGame(1, 'Peta'), 20);
const byKind = (s: GameState, kind: string) => s.facilities.find((f) => f.kind === kind);

describe('peta awal', () => {
  it('semua gedung awal tersambung jalan, beroperasi penuh, efisiensi 100%', () => {
    const s = fresh();
    for (const f of s.facilities) {
      expect(isConnected(s, f)).toBe(true);
      expect(facilityEfficiency(s, f)).toBe(1);
    }
    expect(yardProductionMultiplier(s)).toBe(1);
    expect(placementError(s, 'batam', 'park', 10, 10, false)).toBe('road');
  });
});

describe('aturan penempatan', () => {
  const s = fresh();
  it('menolak di luar peta, di laut, tumpang tindih, dan di atas jalan', () => {
    expect(placementError(s, 'batam', 'warehouse', -1, 0, false)).toBe('bounds');
    expect(placementError(s, 'batam', 'warehouse', 46, 2, false)).toBe('bounds');
    expect(placementError(s, 'batam', 'warehouse', 42, 2, false)).toBe('water');
    expect(placementError(s, 'batam', 'warehouse', 25, 13, false)).toBe('overlap');
    expect(placementError(s, 'batam', 'warehouse', 10, 15, false)).toBe('overlap');
  });

  it('dock/slipway wajib menyentuh garis air', () => {
    expect(placementError(s, 'batam', 'slipwayS', 20, 17, false)).toBe('shore');
    expect(placementError(s, 'batam', 'slipwayS', 34, 17, false)).toBeNull();
  });

  it('gedung harus bersebelahan dengan jalan yang tersambung ke gerbang', () => {
    expect(placementError(s, 'batam', 'warehouse', 10, 17, false)).toBeNull();
    expect(placementError(s, 'batam', 'warehouse', 10, 20, false)).toBe('road');
  });

  it('gedung unik (kantor pusat) hanya satu', () => {
    expect(placementError(s, 'batam', 'headOffice', 10, 17, false)).toBe('unique');
  });

  it('rotasi menukar lebar dan tinggi', () => {
    // Slipway diputar: 4 × 10, tidak lagi menyentuh pantai dari x = 34.
    expect(placementError(s, 'batam', 'slipwayS', 40, 17, true)).toBeNull();
    expect(placementError(s, 'batam', 'slipwayS', 34, 17, true)).toBe('shore');
  });
});

describe('mode bangun', () => {
  it('bangun: bayar, tunggu waktu bangun, lalu beroperasi & berbiaya', () => {
    const s0 = fresh();
    const s1 = applyAction(s0, { type: 'build', kind: 'warehouse', x: 10, y: 17, rotated: false });
    const w = s1.facilities.at(-1);
    expect(w?.constructionDaysLeft).toBe(FACILITIES.warehouse.buildDays);
    expect(s1.company.cash).toBe(s0.company.cash - FACILITIES.warehouse.buildCostUsd);
    expect(dailyCosts(s1).facilities).toBe(dailyCosts(s0).facilities);
    const s2 = run(s1, FACILITIES.warehouse.buildDays);
    expect(s2.facilities.at(-1)?.constructionDaysLeft).toBe(0);
    expect(s2.log.some((e) => e.kind === 'constructionDone')).toBe(true);
    expect(dailyCosts(s2).facilities).toBe(dailyCosts(s0).facilities + 400);
  });

  it('tempat tidak valid atau kas kurang → state sama', () => {
    const s0 = fresh();
    expect(
      applyAction(s0, { type: 'build', kind: 'warehouse', x: 10, y: 20, rotated: false }),
    ).toBe(s0);
    const broke = produce(s0, (d) => {
      d.company.cash = 0;
    });
    expect(applyAction(broke, { type: 'build', kind: 'park', x: 10, y: 17, rotated: false })).toBe(
      broke,
    );
  });

  it('jual: refund 50% dan gedung hilang; kantor pusat & slipway terpakai tidak bisa dijual', () => {
    const s0 = fresh();
    const wh = byKind(s0, 'warehouse');
    if (!wh) throw new Error('no warehouse');
    const s1 = applyAction(s0, { type: 'sellFacility', facilityId: wh.id });
    expect(s1.company.cash).toBe(
      s0.company.cash + FACILITIES.warehouse.buildCostUsd * SELL_REFUND_FRACTION,
    );
    expect(byKind(s1, 'warehouse')).toBeUndefined();
    const hq = byKind(s0, 'headOffice');
    if (!hq) throw new Error('no hq');
    expect(applyAction(s0, { type: 'sellFacility', facilityId: hq.id })).toBe(s0);
    const busy = produce(s0, (d) => {
      const tender = d.tenders[0];
      if (!tender) throw new Error('no tender');
      startProject(d, tender, {
        priceUsd: tender.referencePriceUsd,
        durationDays: tender.durationDays,
      });
      const project = d.projects[0];
      if (project) project.berthId = 'f1';
    });
    expect(applyAction(busy, { type: 'sellFacility', facilityId: 'f1' })).toBe(busy);
  });

  it('pindah: valid ke tempat baru, tidak boleh tumpang tindih', () => {
    const s0 = fresh();
    const hq = byKind(s0, 'headOffice');
    if (!hq) throw new Error('no hq');
    const moved = applyAction(s0, {
      type: 'moveFacility',
      facilityId: hq.id,
      x: 10,
      y: 17,
      rotated: false,
    });
    expect(byKind(moved, 'headOffice')).toMatchObject({ x: 10, y: 17 });
    expect(
      applyAction(s0, { type: 'moveFacility', facilityId: hq.id, x: 24, y: 12, rotated: false }),
    ).toBe(s0);
  });

  it('level gedung dibatasi level kantor pusat', () => {
    const s0 = fresh();
    const wh = byKind(s0, 'warehouse');
    const hq = byKind(s0, 'headOffice');
    if (!wh || !hq) throw new Error('no building');
    expect(upgradeBlocker(s0, wh)).toBe('hqLevel');
    expect(applyAction(s0, { type: 'upgradeFacility', facilityId: wh.id })).toBe(s0);
    const s1 = applyAction(s0, { type: 'upgradeFacility', facilityId: hq.id });
    const wh1 = byKind(s1, 'warehouse');
    if (!wh1) throw new Error('no warehouse');
    expect(upgradeBlocker(s1, wh1)).toBeNull();
  });

  it('upgrade: biaya ×2 per level, butuh waktu, level naik', () => {
    const s0 = produce(fresh(), (d) => {
      const hq = d.facilities.find((f) => f.kind === 'headOffice');
      if (hq) hq.level = 5;
    });
    const wh = byKind(s0, 'warehouse');
    if (!wh) throw new Error('no warehouse');
    expect(upgradeCost(wh)).toBe(FACILITIES.warehouse.buildCostUsd * 2);
    const s1 = applyAction(s0, { type: 'upgradeFacility', facilityId: wh.id });
    expect(byKind(s1, 'warehouse')?.level).toBe(2);
    expect(byKind(s1, 'warehouse')?.constructionDaysLeft).toBeGreaterThan(0);
    expect(s1.company.cash).toBe(s0.company.cash - upgradeCost(wh));
    // Selama upgrade masih membayar biaya level lama.
    expect(dailyCosts(s1).facilities).toBe(dailyCosts(s0).facilities);
  });
});

describe('jalan & konektivitas', () => {
  it('jalan baru harus menyambung ke jaringan; biaya per petak', () => {
    const s0 = fresh();
    const tiles = [
      { x: 10, y: 17 },
      { x: 10, y: 18 },
      { x: 10, y: 19 },
    ];
    const s1 = applyAction(s0, { type: 'buildRoad', tiles });
    expect(s1.company.cash).toBe(s0.company.cash - 3 * ROAD_COST_USD);
    expect(connectedRoads(mapOf(s1, 'batam')).has(tileIndex(mapOf(s1, 'batam'), 10, 19))).toBe(
      true,
    );
    expect(applyAction(s0, { type: 'buildRoad', tiles: [{ x: 10, y: 25 }] })).toBe(s0);
    expect(applyAction(s0, { type: 'buildRoad', tiles: [{ x: 45, y: 17 }] })).toBe(s0);
  });

  it('memutus jalan membuat gedung terputus dan berhenti beroperasi', () => {
    let s = fresh();
    // Putus jalan utama di x = 20: semua gedung di timur terputus dari gerbang.
    s = applyAction(s, { type: 'removeRoad', x: 20, y: 16 });
    const slip = byKind(s, 'slipwayS');
    if (!slip) throw new Error('no slipway');
    expect(isConnected(s, slip)).toBe(false);
    expect(facilityEfficiency(s, slip)).toBe(0);
    // Gerbang tidak bisa dihapus.
    expect(applyAction(s, { type: 'removeRoad', x: 0, y: 16 })).toBe(s);
  });
});

describe('jangkauan utilitas', () => {
  it('tanpa listrik/udara, slipway bekerja lebih lambat', () => {
    const s0 = fresh();
    const comp = byKind(s0, 'compressor');
    const sub = byKind(s0, 'substation');
    if (!comp || !sub) throw new Error('no utilities');
    const noAir = applyAction(s0, { type: 'sellFacility', facilityId: comp.id });
    const slip = byKind(noAir, 'slipwayS');
    if (!slip) throw new Error('no slipway');
    expect(facilityEfficiency(noAir, slip)).toBe(COVERAGE_EFFICIENCY.partial);
    const none = applyAction(noAir, { type: 'sellFacility', facilityId: sub.id });
    expect(facilityEfficiency(none, slip)).toBe(COVERAGE_EFFICIENCY.none);
    expect(productionHoursPerDay(none)).toBeCloseTo(
      320 * COVERAGE_EFFICIENCY.none * workforceFactor(none),
    );
  });

  it('overlay jangkauan mencakup petak dalam radius', () => {
    const s = fresh();
    const power = coverageTiles(s, 'batam', 'power');
    const map = mapOf(s, 'batam');
    expect(power.has(tileIndex(map, 35, 13))).toBe(true);
    expect(power.has(tileIndex(map, 2, 2))).toBe(false);
  });

  it('crane menambah efisiensi produksi setelah jadi (maks. +25%)', () => {
    let s = applyAction(fresh(), { type: 'build', kind: 'crane200', x: 34, y: 17, rotated: false });
    expect(yardProductionMultiplier(s)).toBe(1);
    s = run(s, FACILITIES.crane200.buildDays);
    expect(yardProductionMultiplier(tick(s))).toBeCloseTo(1.2);
  });
});
