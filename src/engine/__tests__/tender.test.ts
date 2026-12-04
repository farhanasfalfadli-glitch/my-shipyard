import { produce } from 'immer';
import { describe, expect, it } from 'vitest';
import { TENDER_VALID_DAYS } from '../../data/tenders';
import { applyAction } from '../actions';
import { createNewGame } from '../newGame';
import { bidBlocker, bidLimits, winChance } from '../tender';
import { firstTugboatTender, run, runUntil } from './helpers';

describe('papan tender', () => {
  it('game baru punya tender tugboat yang bisa ditawar', () => {
    const s = createNewGame(1, 'A');
    const tug = firstTugboatTender(s);
    expect(bidBlocker(s, tug)).toBeNull();
    expect(tug.expiresDay).toBe(TENDER_VALID_DAYS);
    expect(tug.competitorBids.length).toBeGreaterThanOrEqual(1);
  });

  it('rata-rata 2–4 tender baru per minggu, masing-masing berlaku 14 hari', () => {
    let s = createNewGame(5, 'A');
    let generated = 0;
    let lastId = s.nextId;
    for (let week = 0; week < 52; week++) {
      s = run(s, 7);
      generated += s.tenders.filter((t) => t.postedDay > s.day - 7).length;
      for (const t of s.tenders) expect(t.expiresDay - t.postedDay).toBe(TENDER_VALID_DAYS);
      expect(s.nextId).toBeGreaterThanOrEqual(lastId);
      lastId = s.nextId;
    }
    expect(generated / 52).toBeGreaterThanOrEqual(2);
    expect(generated / 52).toBeLessThanOrEqual(4);
    // Tender kedaluwarsa dibuang dari papan.
    expect(s.tenders.every((t) => t.expiresDay > s.day)).toBe(true);
  });

  it('tender kapal yang belum punya fasilitas terkunci', () => {
    const isBig = (shipType: string) => shipType === 'osv' || shipType === 'generalCargo';
    const s = runUntil(createNewGame(9, 'A'), (x) => x.tenders.some((t) => isBig(t.shipType)), 400);
    const big = s.tenders.find((t) => isBig(t.shipType));
    expect(big).toBeDefined();
    if (big) expect(bidBlocker(s, big)).toBe('facility');
  });
});

describe('peluang menang', () => {
  const s = createNewGame(1, 'A');
  const tender = firstTugboatTender(s);
  const ref = tender.referencePriceUsd;
  const days = tender.durationDays;

  it('selalu di antara 0 dan 1', () => {
    const { minPriceUsd, maxPriceUsd } = bidLimits(tender);
    for (const price of [minPriceUsd, ref, maxPriceUsd]) {
      const p = winChance(s, tender, { priceUsd: price, durationDays: days });
      expect(p).toBeGreaterThan(0);
      expect(p).toBeLessThan(1);
    }
  });

  it('harga lebih murah dan durasi lebih cepat menaikkan peluang', () => {
    const base = winChance(s, tender, { priceUsd: ref, durationDays: days });
    expect(
      winChance(s, tender, { priceUsd: Math.round(ref * 0.9), durationDays: days }),
    ).toBeGreaterThan(base);
    expect(
      winChance(s, tender, { priceUsd: ref, durationDays: Math.round(days * 0.9) }),
    ).toBeGreaterThan(base);
  });

  it('reputasi dan hubungan pemilik menaikkan peluang', () => {
    const bid = { priceUsd: ref, durationDays: days };
    const base = winChance(s, tender, bid);
    const famous = produce(s, (d) => {
      d.company.reputation.asia = 90;
    });
    const friend = produce(s, (d) => {
      d.ownerRelations[tender.ownerId] = 100;
    });
    expect(winChance(famous, tender, bid)).toBeGreaterThan(base);
    expect(winChance(friend, tender, bid)).toBeGreaterThan(base);
  });
});

describe('aksi tawar', () => {
  it('menyimpan tawaran yang valid dan menolak yang di luar batas', () => {
    const s = createNewGame(1, 'A');
    const t = firstTugboatTender(s);
    const ok = applyAction(s, {
      type: 'bid',
      tenderId: t.id,
      priceUsd: t.referencePriceUsd,
      durationDays: t.durationDays,
    });
    expect(ok.tenders.find((x) => x.id === t.id)?.bid).toEqual({
      priceUsd: t.referencePriceUsd,
      durationDays: t.durationDays,
    });
    const tooCheap = applyAction(s, {
      type: 'bid',
      tenderId: t.id,
      priceUsd: 1,
      durationDays: t.durationDays,
    });
    expect(tooCheap).toBe(s);
    const withdrawn = applyAction(ok, { type: 'withdrawBid', tenderId: t.id });
    expect(withdrawn.tenders.find((x) => x.id === t.id)?.bid).toBeNull();
  });

  it('tender ditutup pada hari kedaluwarsa: menang → proyek + 10% cair, kalah → log pesaing', () => {
    let wins = 0;
    let losses = 0;
    for (let seed = 1; seed <= 30; seed++) {
      const s0 = createNewGame(seed, 'A');
      const t = firstTugboatTender(s0);
      const s1 = applyAction(s0, {
        type: 'bid',
        tenderId: t.id,
        priceUsd: t.referencePriceUsd,
        durationDays: t.durationDays,
      });
      const s2 = run(s1, TENDER_VALID_DAYS);
      expect(s2.tenders.find((x) => x.id === t.id)).toBeUndefined();
      const last = s2.log.find((e) => e.kind === 'tenderWon' || e.kind === 'tenderLost');
      expect(last?.important).toBe(true);
      if (last?.kind === 'tenderWon') {
        wins += 1;
        expect(s2.projects).toHaveLength(1);
        expect(s2.projects[0]?.paidUsd).toBe(Math.round(t.referencePriceUsd * 0.1));
      } else {
        losses += 1;
        expect(s2.projects).toHaveLength(0);
        expect(s2.competitors.reduce((n, c) => n + c.wins, 0)).toBe(1);
      }
    }
    expect(wins).toBeGreaterThan(0);
    expect(losses).toBeGreaterThan(0);
  });
});
