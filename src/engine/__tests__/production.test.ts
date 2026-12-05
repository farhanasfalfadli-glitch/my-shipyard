import { produce } from 'immer';
import { describe, expect, it } from 'vitest';
import { NEWBUILD_STAGES, PENALTY_CAP_FRACTION } from '../../data/contracts';
import { OWNER_RELATION_START } from '../../data/tenders';
import { applyAction } from '../actions';
import {
  departmentValue,
  materialPriceFactor,
  materialUseFactor,
  productionFactor,
  stageFactor,
} from '../departments';
import { leadDays, orderCost } from '../materials';
import { createNewGame } from '../newGame';
import { workforceFactor } from '../workforce';
import {
  allocateBerths,
  materialShortfall,
  productionHoursPerDay,
  projectProgress,
  startProject,
} from '../production';
import { tick } from '../tick';
import type { GameState, RepairType, Tender } from '../types';
import { firstTugboatTender, noEvents, richGame, run, runUntil } from './helpers';

function withContract(
  state: GameState,
  tender: Tender,
  priceUsd = tender.referencePriceUsd,
): GameState {
  return produce(state, (d) => {
    d.tenders = d.tenders.filter((t) => t.id !== tender.id);
    startProject(d, tender, { priceUsd, durationDays: tender.durationDays });
  });
}

function repairTender(base: Tender, repairType: RepairType = 'docking', days = 10): Tender {
  return {
    ...base,
    id: 'rep',
    kind: 'repair',
    repairType,
    durationDays: days,
    referencePriceUsd: 200_000,
  };
}

describe('produksi New Building', () => {
  it('jam produksi awal = 40 pekerja produksi × 8 jam × skill 2 × moral', () => {
    const s = createNewGame(1, 'A');
    // Galangan awal: departemen produksi netral, hanya moral (70) yang berpengaruh.
    expect(productionFactor(s)).toBe(1);
    expect(productionHoursPerDay(s)).toBeCloseTo(320 * workforceFactor(s));
  });

  it('progres harian = jam tersedia ÷ jam-orang dibutuhkan', () => {
    const s0 = richGame();
    const t = firstTugboatTender(s0);
    const s1 = tick(withContract(s0, t));
    const p = s1.projects[0];
    expect(p).toBeDefined();
    const hours = productionHoursPerDay(s0) * stageFactor(s0, 'steelCutting', true);
    if (p) expect(projectProgress(p)).toBeCloseTo(hours / 28_000, 6);
  });

  it('6 tahap: pembayaran cair 10/15/20/20/0/35% dan total = nilai kontrak', () => {
    const s0 = richGame();
    const t = firstTugboatTender(s0);
    const value = 4_123_457; // angka ganjil untuk menguji pembulatan
    let s = withContract(s0, t, value);
    const paidAt: number[] = [s.projects[0]?.paidUsd ?? -1];
    for (let stage = 0; stage < NEWBUILD_STAGES.length; stage++) {
      s = runUntil(s, (x) => (x.projects[0]?.stageIndex ?? 0) > stage);
      paidAt.push(x(s));
    }
    function x(state: GameState) {
      return state.projects[0]?.paidUsd ?? -1;
    }
    const deltas = paidAt.slice(1).map((v, i) => v - (paidAt[i] ?? 0));
    expect(paidAt[0]).toBe(Math.round(value * 0.1));
    expect(deltas.slice(0, 4)).toEqual([
      Math.round(value * 0.15),
      Math.round(value * 0.2),
      Math.round(value * 0.2),
      0,
    ]);
    expect(paidAt.at(-1)).toBe(value);
    expect(s.projects[0]?.status).toBe('delivered');
    const income = s.ledger
      .filter((e) => e.category === 'contractPayment')
      .reduce((n, e) => n + e.amount, 0);
    expect(income).toBe(value);
  });

  it('kekurangan material menghentikan progres sampai material tiba', () => {
    const s0 = produce(createNewGame(1, 'A'), (d) => {
      d.inventory = { steel: 0, machinery: 0, electronics: 0, paint: 0 };
    });
    const t = firstTugboatTender(s0);
    let s = run(withContract(s0, t), 3);
    expect(s.projects[0]?.stageHoursDone).toBe(0);
    expect(s.projects[0]?.blocked).toBe('material');
    expect(s.log.some((e) => e.kind === 'materialShortage' && e.important)).toBe(true);
    // 400 t kebutuhan × pemborosan tanpa departemen Estimating.
    const need = Math.ceil(400 * materialUseFactor(s));
    expect(materialShortfall(s).steel).toBe(need);

    s = applyAction(s, { type: 'orderMaterial', material: 'steel', quantity: need });
    expect(materialShortfall(s).steel).toBe(0);
    s = run(s, leadDays(s, 'steel'));
    expect(s.inventory.steel).toBeGreaterThan(0);
    s = tick(s);
    expect(s.projects[0]?.stageHoursDone).toBeGreaterThan(0);
    expect(s.projects[0]?.blocked).toBeNull();
  });

  it('pesan material: bayar di muka, tolak jika kas kurang', () => {
    const s0 = createNewGame(1, 'A');
    const s1 = applyAction(s0, { type: 'orderMaterial', material: 'paint', quantity: 10 });
    expect(s1.company.cash).toBe(s0.company.cash - orderCost(s0, 'paint', 10));
    // Tanpa kantor procurement harga 5% lebih mahal (departemen lemah).
    expect(orderCost(s0, 'paint', 10)).toBe(Math.round(50_000 * materialPriceFactor(s0)));
    expect(s1.materialOrders).toHaveLength(1);
    const broke = produce(s0, (d) => {
      d.company.cash = 100;
    });
    expect(applyAction(broke, { type: 'orderMaterial', material: 'paint', quantity: 10 })).toBe(
      broke,
    );
  });

  it('terlambat: penalti harian, dibatasi 10% nilai kontrak, hubungan pemilik turun', () => {
    const s0 = richGame();
    const t = { ...firstTugboatTender(s0), durationDays: 10 };
    let s = withContract(s0, t, 1_000_000);
    s = run(s, 11);
    expect(s.log.some((e) => e.kind === 'projectLate')).toBe(true);
    // Tanpa kantor legal penalti lebih berat.
    expect(s.projects[0]?.penaltyPaidUsd).toBe(
      Math.round(t.penaltyPerDayUsd * departmentValue(s0, 'legal')),
    );
    s = runUntil(s, (x) => x.projects[0]?.status === 'delivered');
    expect(s.projects[0]?.penaltyPaidUsd).toBeLessThanOrEqual(1_000_000 * PENALTY_CAP_FRACTION);
    expect(s.ownerRelations[t.ownerId]).toBeLessThan(OWNER_RELATION_START);
  });

  it('tepat waktu menaikkan hubungan pemilik', () => {
    const s0 = noEvents(richGame());
    const t = firstTugboatTender(s0);
    const s = runUntil(withContract(s0, t), (x) => x.projects[0]?.status === 'delivered');
    expect(s.ownerRelations[t.ownerId]).toBeGreaterThan(OWNER_RELATION_START);
  });
});

describe('repair & dock', () => {
  it('repair cair 50% di awal dan 50% saat selesai', () => {
    const s0 = richGame();
    const t = repairTender(firstTugboatTender(s0));
    let s = withContract(s0, t, 200_001);
    expect(s.projects[0]?.paidUsd).toBe(100_001);
    s = runUntil(s, (x) => x.projects[0]?.status === 'delivered');
    expect(s.projects[0]?.paidUsd).toBe(200_001);
  });

  it('repair dan New Building berebut satu slipway', () => {
    const s0 = richGame();
    const tug = firstTugboatTender(s0);
    // Tugboat sampai tahap keel laying (butuh slipway).
    let s = runUntil(
      withContract(s0, tug),
      (x) => x.projects[0]?.berthId !== null && (x.projects[0]?.stageIndex ?? 0) >= 1,
    );
    expect(s.projects[0]?.berthId).toBe('f1');
    s = withContract(s, repairTender(tug));
    s = tick(s);
    const repair = s.projects.find((p) => p.kind === 'repair');
    expect(repair?.berthId).toBeNull();
    expect(repair?.blocked).toBe('berth');
    expect(repair?.stageHoursDone).toBe(0);
  });

  it('alokasi dock: repair didahulukan saat slipway kosong', () => {
    const s0 = richGame();
    const tug = firstTugboatTender(s0);
    const s = produce(withContract(withContract(s0, tug), repairTender(tug)), (d) => {
      const nb = d.projects[0];
      if (nb) nb.stageIndex = 1; // NB juga butuh slipway
      allocateBerths(d);
    });
    expect(s.projects.find((p) => p.kind === 'repair')?.berthId).toBe('f1');
    expect(s.projects.find((p) => p.kind === 'newbuild')?.berthId).toBeNull();
  });

  it('temuan tambahan: bisa diterima (nilai & jam naik) atau ditolak', () => {
    let offered: GameState | null = null;
    for (let seed = 1; seed <= 40 && !offered; seed++) {
      const s0 = richGame(seed);
      const s = runUntil(
        withContract(s0, repairTender(firstTugboatTender(s0), 'collision', 30)),
        (x) => x.projects[0]?.variationRolled === true,
      );
      if (s.projects[0]?.variation?.status === 'offered') offered = s;
    }
    expect(offered).not.toBeNull();
    if (!offered) return;
    const p = offered.projects[0];
    if (!p?.variation) throw new Error('tidak ada variation');
    const accepted = applyAction(offered, {
      type: 'answerVariation',
      projectId: p.id,
      accept: true,
    });
    expect(accepted.projects[0]?.contractValueUsd).toBe(p.contractValueUsd + p.variation.priceUsd);
    expect(accepted.projects[0]?.totalHours).toBe(p.totalHours + p.variation.extraHours);
    const done = runUntil(accepted, (x) => x.projects[0]?.status === 'delivered');
    expect(done.projects[0]?.paidUsd).toBe(p.contractValueUsd + p.variation.priceUsd);

    const declined = applyAction(offered, {
      type: 'answerVariation',
      projectId: p.id,
      accept: false,
    });
    expect(declined.projects[0]?.variation?.status).toBe('declined');
    expect(applyAction(declined, { type: 'answerVariation', projectId: p.id, accept: true })).toBe(
      declined,
    );
  });
});
