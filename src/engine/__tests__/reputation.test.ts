import { produce } from 'immer';
import { describe, expect, it } from 'vitest';
import { REPUTATION_ON_TIME } from '../../data/finance';
import { changeReputation } from '../reputation';
import { createNewGame } from '../newGame';
import { startProject } from '../production';
import { firstTugboatTender, noEvents, richGame, runUntil, withFacility } from './helpers';

describe('reputasi per wilayah', () => {
  it('dibatasi 0–100', () => {
    const s = produce(createNewGame(1, 'A'), (d) => {
      changeReputation(d, 'all', 500);
      changeReputation(d, 'europe', -1000);
    });
    expect(s.company.reputation).toEqual({ asia: 100, europe: 0, americas: 100 });
  });

  it('serah tepat waktu menaikkan reputasi wilayah pemilik; cacat menurunkannya', () => {
    // QC lab level 5: peluang cacat kecil, jadi hasil utama = bonus tepat waktu.
    const s0 = noEvents(withFacility(richGame(), 'qcLab', 26, 17, 5));
    const t = firstTugboatTender(s0);
    const signed = produce(s0, (d) => {
      d.tenders = d.tenders.filter((x) => x.id !== t.id);
      startProject(d, t, { priceUsd: t.referencePriceUsd, durationDays: t.durationDays });
    });
    const done = runUntil(signed, (x) => x.projects[0]?.status === 'delivered');
    const defect = done.log.some((e) => e.kind === 'defect');
    const expected = s0.company.reputation.asia + REPUTATION_ON_TIME - (defect ? 3 : 0);
    expect(done.company.reputation.asia).toBeGreaterThanOrEqual(expected);
  });

  it('cacat: klaim garansi dicatat sebagai penalti', () => {
    // Tanpa QC lab & fokus biaya → peluang cacat tinggi; cari seed yang cacat.
    for (let seed = 1; seed < 40; seed++) {
      const s0 = produce(noEvents(richGame(seed)), (d) => {
        d.policy.focus = 'cost';
      });
      const t = firstTugboatTender(s0);
      const signed = produce(s0, (d) => {
        d.tenders = d.tenders.filter((x) => x.id !== t.id);
        startProject(d, t, { priceUsd: 1_000_000, durationDays: t.durationDays });
      });
      const done = runUntil(signed, (x) => x.projects[0]?.status === 'delivered');
      const defect = done.log.find((e) => e.kind === 'defect');
      if (!defect) continue;
      expect(defect.params.claimUsd).toBe(Math.round(1_000_000 * 0.02 * 1.15));
      return;
    }
    throw new Error('tidak ada cacat dalam 40 seed');
  });
});
