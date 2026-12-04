import { describe, expect, it } from 'vitest';
import { applyAction } from '../actions';
import { STATE_VERSION } from '../constants';
import { createNewGame } from '../newGame';
import { migrate, parseSave, SAVE_FORMAT, serializeGame } from '../save';
import { tick } from '../tick';
import type { GameState } from '../types';
import { firstTugboatTender, run } from './helpers';

function midGame(): GameState {
  const s0 = createNewGame(7, 'PT Simpan');
  const t = firstTugboatTender(s0);
  let s = applyAction(s0, {
    type: 'bid',
    tenderId: t.id,
    priceUsd: Math.round(t.referencePriceUsd * 0.6),
    durationDays: t.durationDays,
  });
  s = applyAction(s, { type: 'takeLoan', tier: 2, amountUsd: 500_000 });
  return run(s, 200);
}

describe('save / load', () => {
  it('save → load menghasilkan state identik, dan lanjutannya juga identik', () => {
    const s = midGame();
    const parsed = parseSave(serializeGame(s, 123));
    if (!parsed.ok) throw new Error(parsed.error);
    expect(parsed.state).toEqual(s);
    expect(parsed.meta).toEqual({
      companyName: 'PT Simpan',
      day: s.day,
      cash: s.company.cash,
      savedAt: 123,
    });
    let a = s;
    let b = parsed.state;
    for (let i = 0; i < 100; i++) {
      a = tick(a);
      b = tick(b);
    }
    expect(b).toEqual(a);
  });

  it('save rusak atau asing tidak membuat crash', () => {
    expect(parseSave('{bukan json')).toEqual({ ok: false, error: 'corrupt' });
    expect(parseSave('null')).toEqual({ ok: false, error: 'corrupt' });
    expect(parseSave(JSON.stringify({ format: 'lain', state: {} }))).toEqual({
      ok: false,
      error: 'corrupt',
    });
    const broken = JSON.parse(serializeGame(createNewGame(1, 'A'), 0)) as {
      state: Record<string, unknown>;
    };
    delete broken.state.facilities;
    expect(parseSave(JSON.stringify(broken))).toEqual({ ok: false, error: 'corrupt' });
  });

  it('versi tak dikenal ditolak', () => {
    const future = { format: SAVE_FORMAT, state: { ...createNewGame(1, 'A'), version: 999 } };
    expect(parseSave(JSON.stringify(future))).toEqual({ ok: false, error: 'version' });
    expect(() => migrate({ version: 'x' })).toThrow();
  });

  it('migrasi v1 → v2 menambah field M4 dengan nilai awal', () => {
    const v2 = createNewGame(1, 'A');
    // Bentuk save v1 (M3): tanpa field M4.
    const m4Fields = new Set([
      'policy',
      'heads',
      'headCandidates',
      'loans',
      'hedges',
      'pendingEvent',
      'eventCooldowns',
      'modifiers',
      'strikeDaysLeft',
      'lastAccidentDay',
      'negativeCashDays',
      'gameOver',
    ]);
    const v1 = {
      ...Object.fromEntries(Object.entries(v2).filter(([k]) => !m4Fields.has(k))),
      version: 1,
      facilities: v2.facilities.map((f) =>
        Object.fromEntries(Object.entries(f).filter(([k]) => k !== 'downDays')),
      ),
      workforce: v2.workforce.map((g) =>
        Object.fromEntries(Object.entries(g).filter(([k]) => k !== 'training')),
      ),
    };
    const parsed = parseSave(JSON.stringify({ format: SAVE_FORMAT, state: v1 }));
    if (!parsed.ok) throw new Error(parsed.error);
    expect(parsed.state.version).toBe(STATE_VERSION);
    expect(parsed.state.loans).toEqual([]);
    expect(parsed.state.policy).toEqual({ overtime: false, focus: 'balanced' });
    expect(parsed.state.facilities.every((f) => f.downDays === 0)).toBe(true);
    expect(parsed.state.workforce.every((g) => g.training === 0)).toBe(true);
    // Game hasil migrasi tetap bisa berjalan.
    expect(() => run(parsed.state, 30)).not.toThrow();
  });
});
