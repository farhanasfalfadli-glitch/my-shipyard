import { produce } from 'immer';
import { describe, expect, it } from 'vitest';
import { OVERTIME_PRODUCTION, OVERTIME_WAGE } from '../../data/workforce';
import { applyAction } from '../actions';
import { moraleTarget } from '../departments';
import { dailyCosts } from '../finance';
import { createNewGame } from '../newGame';
import { productionHoursPerDay } from '../production';
import { tick } from '../tick';
import { accidentChance, averageMorale, workforceFactor } from '../workforce';
import { firstTugboatTender, richGame, run, runUntil, withFacility } from './helpers';

describe('tenaga kerja & moral', () => {
  it('moral bergerak 1 poin/hari menuju target (tanpa kantin/klinik = 65)', () => {
    const s0 = createNewGame(1, 'A');
    expect(moraleTarget(s0)).toBe(65);
    const s3 = run(s0, 3);
    expect(averageMorale(s3)).toBe(67);
    expect(averageMorale(run(s0, 20))).toBe(65);
  });

  it('lembur: produksi +20%, upah +50%, moral turun, risiko naik', () => {
    const s0 = createNewGame(1, 'A');
    const ot = applyAction(s0, { type: 'setPolicy', overtime: true });
    expect(productionHoursPerDay(ot)).toBeCloseTo(productionHoursPerDay(s0) * OVERTIME_PRODUCTION);
    const baseWages = dailyCosts(s0).wages;
    expect(dailyCosts(ot).wages).toBe(Math.round(baseWages * OVERTIME_WAGE));
    expect(moraleTarget(ot)).toBeLessThan(moraleTarget(s0));
  });

  it('PHK menurunkan moral pekerja yang tersisa', () => {
    const s0 = createNewGame(1, 'A');
    const s1 = applyAction(s0, { type: 'fire', role: 'painter', count: 1 });
    expect(averageMorale(s1)).toBeLessThan(averageMorale(s0));
  });

  it('pelatihan HRD menaikkan skill (maks. 5)', () => {
    const s0 = withFacility(createNewGame(1, 'A'), 'hrdOffice', 26, 17, 5);
    const s = run(s0, 90);
    const welder = s.workforce.find((g) => g.role === 'welder');
    expect(welder?.skill).toBe(3);
    expect(s.log.some((e) => e.kind === 'skillUp')).toBe(true);
    // Tanpa HRD skill tetap.
    expect(run(createNewGame(1, 'A'), 90).workforce.find((g) => g.role === 'welder')?.skill).toBe(
      2,
    );
  });

  it('moral rendah memicu mogok: produksi berhenti, lalu selesai', () => {
    // Moral ditahan rendah setiap hari sampai mogok terjadi.
    let striking = createNewGame(1, 'A');
    for (let i = 0; i < 400 && striking.strikeDaysLeft === 0; i++) {
      striking = tick(
        produce(striking, (d) => {
          for (const g of d.workforce) g.morale = 5;
        }),
      );
    }
    expect(striking.strikeDaysLeft).toBeGreaterThan(0);
    expect(workforceFactor(striking)).toBe(0);
    expect(productionHoursPerDay(striking)).toBe(0);
    expect(striking.log.some((e) => e.kind === 'strike' && e.important)).toBe(true);
    const after = runUntil(striking, (x) => x.strikeDaysLeft === 0, 20);
    expect(after.log.some((e) => e.kind === 'strikeEnded')).toBe(true);
  });
});

describe('HSE & kecelakaan', () => {
  function busyYard() {
    const s0 = richGame();
    const t = firstTugboatTender(s0);
    const won = applyAction(s0, {
      type: 'bid',
      tenderId: t.id,
      priceUsd: Math.round(t.referencePriceUsd * 0.5),
      durationDays: t.durationDays,
    });
    return runUntil(won, (x) => x.projects.some((p) => p.berthId !== null), 400);
  }

  it('tanpa proyek di dock tidak ada risiko; HSE Officer menurunkan risiko', () => {
    expect(accidentChance(createNewGame(1, 'A'))).toBe(0);
    const s = busyYard();
    const base = accidentChance(s);
    expect(base).toBeGreaterThan(0);
    const moreHse = applyAction(s, { type: 'hire', role: 'hseOfficer', count: 4 });
    expect(accidentChance(moreHse)).toBeLessThan(base);
    expect(accidentChance(applyAction(s, { type: 'setPolicy', overtime: true }))).toBeGreaterThan(
      base,
    );
  });

  it('kecelakaan menghentikan dock 3–10 hari dan memotong reputasi', () => {
    const s0 = produce(busyYard(), (d) => {
      // Paksa risiko sangat tinggi lewat pengali sementara.
      d.modifiers.push({ key: 'accident', factor: 200, daysLeft: 99, source: 'test' });
    });
    let s = s0;
    for (let i = 0; i < 30 && s.lastAccidentDay === null; i++) s = tick(s);
    expect(s.lastAccidentDay).not.toBeNull();
    const down = s.facilities.find((f) => f.downDays > 0);
    expect(down).toBeDefined();
    expect(down?.downDays).toBeGreaterThanOrEqual(2);
    expect(down?.downDays).toBeLessThanOrEqual(10);
    expect(s.company.reputation.asia).toBeLessThan(s0.company.reputation.asia);
    const project = s.projects.find((p) => p.berthId === down?.id);
    if (project) expect(tick(s).projects.find((p) => p.id === project.id)?.blocked).toBe('berth');
  });
});
