import { describe, expect, it } from 'vitest';
import { NEWBUILD_SIGNING_PAYMENT, NEWBUILD_STAGES } from '../../data/contracts';
import { TENDER_VALID_DAYS } from '../../data/tenders';
import { applyAction } from '../actions';
import { createNewGame } from '../newGame';
import { materialShortfall } from '../production';
import { tick } from '../tick';
import type { GameState, Material } from '../types';
import { firstTugboatTender } from './helpers';

const MATERIALS: Material[] = ['steel', 'machinery', 'electronics', 'paint'];

/** Main seperti pemain: tawar tugboat, pesan material kurang, jalankan waktu sampai diserahkan. */
function playFirstTugboat(seed: number): { state: GameState; won: boolean; value: number } {
  let s = createNewGame(seed, 'Skenario');
  const t = firstTugboatTender(s);
  const value = Math.round(t.referencePriceUsd * 0.85);
  s = applyAction(s, {
    type: 'bid',
    tenderId: t.id,
    priceUsd: value,
    durationDays: t.durationDays,
  });
  for (let i = 0; i < TENDER_VALID_DAYS; i++) s = tick(s);
  if (s.projects.length === 0) return { state: s, won: false, value };
  for (let day = 0; day < 400 && s.projects[0]?.status !== 'delivered'; day++) {
    const short = materialShortfall(s);
    for (const m of MATERIALS) {
      if (short[m] > 0)
        s = applyAction(s, { type: 'orderMaterial', material: m, quantity: short[m] });
    }
    s = tick(s);
  }
  return { state: s, won: true, value };
}

describe('skenario DoD M2: menang tender tugboat lalu menyerahkannya', () => {
  it('uang cair sesuai tabel 3.5 dan total = nilai kontrak', () => {
    let result: ReturnType<typeof playFirstTugboat> | null = null;
    for (let seed = 1; seed <= 20 && !result?.won; seed++) result = playFirstTugboat(seed);
    expect(result?.won).toBe(true);
    if (!result) return;
    const { state, value } = result;
    const project = state.projects[0];
    expect(project?.status).toBe('delivered');

    // Log pembayaran tiap tahap sesuai tabel.
    const stageLogs = state.log.filter((e) => e.kind === 'stageCompleted');
    expect(stageLogs.map((e) => e.params['stage'])).toEqual(
      NEWBUILD_STAGES.slice(0, -1).map((st) => st.id),
    );
    expect(stageLogs.map((e) => e.params['amountUsd'])).toEqual(
      NEWBUILD_STAGES.slice(0, -1).map((st) => Math.round(value * st.payment)),
    );
    const delivered = state.log.find((e) => e.kind === 'projectDelivered');
    expect(delivered?.important).toBe(true);

    const income = state.ledger
      .filter((e) => e.category === 'contractPayment')
      .reduce((n, e) => n + e.amount, 0);
    expect(income).toBe(value);
    expect(project?.paidUsd).toBe(value);
    expect(Math.round(value * NEWBUILD_SIGNING_PAYMENT)).toBeGreaterThan(0);
    // Tidak ada stok negatif.
    for (const m of MATERIALS) expect(state.inventory[m]).toBeGreaterThanOrEqual(0);
  });
});
