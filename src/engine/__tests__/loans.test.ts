import { produce } from 'immer';
import { describe, expect, it } from 'vitest';
import { BANKRUPTCY_DAYS, HEDGE_OPTIONS, LOAN_TIERS } from '../../data/finance';
import { applyAction } from '../actions';
import { dailyCosts } from '../finance';
import { dailyInterest, hedgeCost, hedgedTons, loanAvailable, loanLimit, loanRate } from '../loans';
import { orderCost } from '../materials';
import { createNewGame } from '../newGame';
import { tick } from '../tick';
import { run, withFacility } from './helpers';

describe('pinjaman bank', () => {
  it('3 tier: tier 1 butuh reputasi 40; limit dari aset', () => {
    const s0 = createNewGame(1, 'A');
    expect(LOAN_TIERS).toHaveLength(3);
    expect(loanLimit(s0, 0)).toBe(0); // reputasi Asia awal 30
    expect(loanLimit(s0, 1)).toBeGreaterThan(0);
    expect(loanLimit(s0, 2)).toBeGreaterThan(loanLimit(s0, 1) - 1);
    const famous = produce(s0, (d) => {
      d.company.reputation.asia = 50;
    });
    expect(loanLimit(famous, 0)).toBeGreaterThan(0);
  });

  it('ambil, bunga harian, lunasi', () => {
    const s0 = createNewGame(1, 'A');
    const s1 = applyAction(s0, { type: 'takeLoan', tier: 1, amountUsd: 1_000_000 });
    expect(s1.company.cash).toBe(s0.company.cash + 1_000_000);
    expect(s1.loans).toHaveLength(1);
    // Tanpa kantor keuangan bunga +2%/tahun (departemen lemah).
    expect(s1.loans[0]?.ratePerYear).toBeCloseTo(0.11);
    expect(dailyInterest(s1)).toBe(Math.round((1_000_000 * 0.11) / 365));
    expect(dailyCosts(s1).total).toBe(dailyCosts(s0).total + dailyInterest(s1));
    const s2 = tick(s1);
    expect(s2.ledger.find((e) => e.category === 'interest')?.amount).toBe(-dailyInterest(s1));
    // Melebihi limit ditolak.
    expect(
      applyAction(s1, { type: 'takeLoan', tier: 1, amountUsd: loanAvailable(s1, 1) + 1 }),
    ).toBe(s1);
    const loan = s2.loans[0];
    if (!loan) throw new Error('no loan');
    const s3 = applyAction(s2, { type: 'repayLoan', loanId: loan.id, amountUsd: 400_000 });
    expect(s3.loans[0]?.principalUsd).toBe(600_000);
    const s4 = applyAction(s3, { type: 'repayLoan', loanId: loan.id, amountUsd: 9_999_999 });
    expect(s4.loans).toHaveLength(0);
    expect(s4.company.cash).toBe(s3.company.cash - 600_000);
  });

  it('kantor keuangan menurunkan bunga', () => {
    const s0 = createNewGame(1, 'A');
    expect(loanRate(withFacility(s0, 'financeOffice', 26, 17, 3), 1)).toBeLessThan(loanRate(s0, 1));
  });
});

describe('hedging baja', () => {
  it('premi dibayar di muka; pesanan baja memakai harga terkunci', () => {
    const s0 = createNewGame(1, 'A');
    const option = HEDGE_OPTIONS[0];
    if (!option) throw new Error('no option');
    const cost = hedgeCost(s0, 500, option.days);
    expect(cost).toBe(Math.round(500 * s0.market.steelPrice * option.premium));
    expect(hedgeCost(s0, 500, 7)).toBeNull();
    const s1 = applyAction(s0, { type: 'buyHedge', tons: 500, days: option.days });
    expect(s1.company.cash).toBe(s0.company.cash - (cost ?? 0));
    expect(hedgedTons(s1)).toBe(500);
    // Harga spot naik 50%: pesanan tetap memakai harga terkunci.
    const spike = produce(s1, (d) => {
      d.market.steelPrice = Math.round(d.market.steelPrice * 1.5);
    });
    expect(orderCost(spike, 'steel', 400)).toBe(orderCost(s0, 'steel', 400));
    const s2 = applyAction(spike, { type: 'orderMaterial', material: 'steel', quantity: 400 });
    expect(hedgedTons(s2)).toBe(100);
    // Kedaluwarsa.
    expect(hedgedTons(run(s2, option.days + 1))).toBe(0);
  });
});

describe('kondisi kalah', () => {
  it(`kas negatif ${String(BANKRUPTCY_DAYS)} hari berturut-turut → bangkrut, waktu berhenti`, () => {
    const s0 = produce(createNewGame(1, 'A'), (d) => {
      d.company.cash = -1;
    });
    const s1 = tick(s0);
    expect(s1.negativeCashDays).toBe(1);
    expect(s1.log.some((e) => e.kind === 'cashNegative' && e.important)).toBe(true);
    const over = run(s0, BANKRUPTCY_DAYS);
    expect(over.gameOver?.reason).toBe('bankrupt');
    expect(over.log.some((e) => e.kind === 'bankrupt')).toBe(true);
    expect(tick(over)).toBe(over);
    expect(applyAction(over, { type: 'hire', role: 'welder', count: 1 })).toBe(over);
  });

  it('kas kembali positif mereset hitungan', () => {
    let s = produce(createNewGame(1, 'A'), (d) => {
      d.company.cash = -1;
    });
    s = run(s, 10);
    expect(s.negativeCashDays).toBe(10);
    s = produce(s, (d) => {
      d.company.cash = 1_000_000;
    });
    expect(tick(s).negativeCashDays).toBe(0);
  });
});
