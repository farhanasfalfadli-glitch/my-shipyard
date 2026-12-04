import { produce } from 'immer';
import { describe, expect, it } from 'vitest';
import { createNewGame } from '../newGame';
import { berthSchedule, monthlyReport, profitAndLoss } from '../reports';
import { applyAction } from '../actions';
import { firstTugboatTender, run, runUntil } from './helpers';

describe('laporan keuangan', () => {
  it('monthlyReport merekonstruksi kas akhir bulan secara konsisten', () => {
    const s = run(createNewGame(3, 'Uji'), 100);
    const rows = monthlyReport(s);
    expect(rows.at(-1)?.cashEnd).toBe(s.company.cash);
    expect(rows[0]?.month).toBe(0);
    for (let i = 1; i < rows.length; i++) {
      const prev = rows[i - 1];
      const row = rows[i];
      if (!prev || !row) throw new Error('baris hilang');
      expect(row.cashEnd - prev.cashEnd).toBe(row.net);
      expect(row.net).toBe(row.income - row.expense);
    }
    // Kas awal = kas akhir bulan pertama dikurangi arus bulan itu.
    const first = rows[0];
    if (!first) throw new Error('baris hilang');
    expect(first.cashEnd - first.net).toBe(createNewGame(3, 'Uji').company.cash);
  });

  it('monthlyReport dibatasi jumlah bulan', () => {
    const s = run(createNewGame(3, 'Uji'), 500);
    const rows = monthlyReport(s, 6);
    expect(rows).toHaveLength(6);
    expect(rows.every((r) => r.income >= 0 && r.expense >= 0)).toBe(true);
  });

  it('profitAndLoss menjumlah per kategori dan totalnya = arus bersih bulan itu', () => {
    const s = run(createNewGame(3, 'Uji'), 40);
    const pnl = profitAndLoss(s, 0);
    expect(pnl.wages).toBeLessThan(0);
    expect(pnl.contractPayment).toBe(0);
    const total = Object.values(pnl).reduce((a, b) => a + b, 0);
    expect(total).toBe(monthlyReport(s).find((r) => r.month === 0)?.net);
  });
});

describe('jadwal berth (Gantt)', () => {
  it('mencantumkan semua slipway/dock dan proyek yang memakainya', () => {
    const start = produce(createNewGame(1, 'Uji'), (d) => {
      d.inventory.steel = 10_000;
    });
    const tender = firstTugboatTender(start);
    let s = applyAction(start, {
      type: 'bid',
      tenderId: tender.id,
      priceUsd: Math.round(tender.referencePriceUsd * 0.7),
      durationDays: tender.durationDays,
    });
    const empty = berthSchedule(s);
    expect(empty.rows.map((r) => r.berth.kind)).toEqual(['slipwayS']);
    expect(empty.waiting).toEqual([]);
    s = runUntil(s, (x) => x.projects.some((p) => p.berthId !== null), 400);
    const schedule = berthSchedule(s);
    const used = schedule.rows.flatMap((r) => r.projects);
    const project = s.projects.find((p) => p.berthId !== null);
    expect(project).toBeDefined();
    expect(used).toContain(project);
  });
});
