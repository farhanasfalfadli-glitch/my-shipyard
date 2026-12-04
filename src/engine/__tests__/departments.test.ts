import { produce } from 'immer';
import { describe, expect, it } from 'vitest';
import { DEPARTMENT_ORDER, DEPARTMENTS } from '../../data/departments';
import { TRAITS } from '../../data/heads';
import { applyAction } from '../actions';
import {
  accidentFactor,
  defectChance,
  departmentLevel,
  departmentValue,
  logisticsFactor,
  materialPriceFactor,
  productionFactor,
  stageFactor,
  tenderCountFactor,
} from '../departments';
import { dailyCosts } from '../finance';
import { createNewGame } from '../newGame';
import { tick } from '../tick';
import { withFacility } from './helpers';

/** Arah "lebih baik" tiap efek: +1 = makin besar makin baik. */
const BETTER: Record<string, 1 | -1> = {
  policyStrength: 1,
  tenderCount: 1,
  materialUse: -1,
  newbuildSpeed: 1,
  productionSpeed: 1,
  materialPrice: -1,
  logisticsRange: 1,
  stageSpeed: 1,
  defectChance: -1,
  accidentRisk: -1,
  breakdownRisk: -1,
  trainingRate: 1,
  interestDelta: -1,
  penaltyFactor: -1,
  efficiency: 1,
  researchSpeed: 1,
  moraleBonus: 1,
};

describe('22 departemen', () => {
  it('ada 22 departemen dan tiap efek membaik seiring level', () => {
    expect(DEPARTMENT_ORDER).toHaveLength(22);
    expect(new Set(DEPARTMENT_ORDER).size).toBe(22);
    for (const id of DEPARTMENT_ORDER) {
      const { values, effect } = DEPARTMENTS[id];
      const dir = BETTER[effect];
      expect(dir, effect).toBeDefined();
      for (let i = 1; i < values.length; i++) {
        expect(
          ((values[i] ?? 0) - (values[i - 1] ?? 0)) * (dir ?? 1),
          `${id} L${String(i)}`,
        ).toBeGreaterThan(0);
      }
    }
  });

  it('level departemen = level gedungnya; tanpa gedung = 0', () => {
    const s0 = createNewGame(1, 'A');
    expect(departmentLevel(s0, 'ceo')).toBe(1);
    expect(departmentLevel(s0, 'docking')).toBe(1);
    expect(departmentLevel(s0, 'marketing')).toBe(0);
    const s1 = withFacility(s0, 'commercialOffice', 26, 17, 3);
    expect(departmentLevel(s1, 'marketing')).toBe(3);
    expect(departmentValue(s1, 'marketing')).toBe(DEPARTMENTS.marketing.values[3]);
    // Gedung yang tidak tersambung jalan tidak dihitung.
    expect(departmentLevel(withFacility(s0, 'commercialOffice', 10, 2, 3), 'marketing')).toBe(0);
  });

  it('efek terasa: marketing → tender, procurement → harga, qaqc → cacat, hse → kecelakaan', () => {
    const s0 = createNewGame(1, 'A');
    expect(tenderCountFactor(withFacility(s0, 'commercialOffice'))).toBeGreaterThan(
      tenderCountFactor(s0),
    );
    expect(materialPriceFactor(withFacility(s0, 'procurementOffice'))).toBeLessThan(
      materialPriceFactor(s0),
    );
    expect(defectChance(withFacility(s0, 'qcLab'))).toBeLessThan(defectChance(s0));
    const strongHse = produce(s0, (d) => {
      const post = d.facilities.find((f) => f.kind === 'substation');
      if (post) post.kind = 'hsePost';
    });
    expect(accidentFactor(strongHse)).toBeLessThan(accidentFactor(s0));
    expect(productionFactor(withFacility(s0, 'ppcOffice'))).toBeGreaterThan(productionFactor(s0));
    expect(stageFactor(withFacility(s0, 'pipeShop'), 'outfitting', true)).toBeGreaterThan(
      stageFactor(s0, 'outfitting', true),
    );
  });

  it('logistik: gudang jauh dari dock memperlambat; tanpa gudang lebih lambat lagi', () => {
    const s0 = createNewGame(1, 'A');
    expect(logisticsFactor(s0)).toBe(1);
    const far = produce(s0, (d) => {
      const wh = d.facilities.find((f) => f.kind === 'warehouse');
      if (wh) wh.x = 8;
    });
    expect(logisticsFactor(far)).toBeLessThan(1);
    expect(logisticsFactor(far)).toBeGreaterThanOrEqual(0.7);
    const none = produce(s0, (d) => {
      d.facilities = d.facilities.filter((f) => f.kind !== 'warehouse');
    });
    expect(logisticsFactor(none)).toBe(0.8);
  });

  it('kebijakan fokus: kecepatan menaikkan produksi & risiko; kualitas menurunkan cacat', () => {
    const s0 = createNewGame(1, 'A');
    const speed = applyAction(s0, { type: 'setPolicy', focus: 'speed' });
    expect(productionFactor(speed)).toBeGreaterThan(productionFactor(s0));
    expect(accidentFactor(speed)).toBeGreaterThan(accidentFactor(s0));
    const quality = applyAction(s0, { type: 'setPolicy', focus: 'quality' });
    expect(defectChance(quality)).toBeLessThan(defectChance(s0));
    expect(applyAction(s0, { type: 'setPolicy', focus: 'balanced' })).toBe(s0);
  });
});

describe('kepala departemen', () => {
  it('kandidat diperbarui tiap bulan; rekrut butuh gedung; gaji masuk biaya harian', () => {
    const s0 = createNewGame(1, 'A');
    expect(s0.headCandidates).toHaveLength(3);
    const c = s0.headCandidates[0];
    if (!c) throw new Error('no candidate');
    expect(Object.keys(TRAITS)).toContain(c.trait);
    // Marketing belum punya gedung.
    expect(
      applyAction(s0, { type: 'hireHead', candidateId: c.id, departmentId: 'marketing' }),
    ).toBe(s0);
    const s1 = applyAction(s0, { type: 'hireHead', candidateId: c.id, departmentId: 'ceo' });
    expect(s1.heads.ceo?.id).toBe(c.id);
    expect(s1.headCandidates).toHaveLength(2);
    expect(dailyCosts(s1).wages).toBe(dailyCosts(s0).wages + c.salaryUsd);
    const s2 = applyAction(s1, { type: 'fireHead', departmentId: 'ceo' });
    expect(s2.heads.ceo).toBeUndefined();

    let s = s1;
    while (s.day < 31) s = tick(s);
    expect(s.headCandidates).toHaveLength(3);
    expect(s.headCandidates.map((h) => h.id)).not.toContain(c.id);
  });

  it('sifat kepala berpengaruh (mis. hemat → material lebih murah)', () => {
    const s0 = produce(createNewGame(1, 'A'), (d) => {
      d.heads.ceo = { id: 'x', name: 'Uji', trait: 'frugal', salaryUsd: 300 };
    });
    expect(materialPriceFactor(s0)).toBeCloseTo(materialPriceFactor(createNewGame(1, 'A')) * 0.95);
  });
});
