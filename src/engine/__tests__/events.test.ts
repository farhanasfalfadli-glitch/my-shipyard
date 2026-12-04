import { produce } from 'immer';
import { describe, expect, it } from 'vitest';
import { EVENT_AUTO_RESOLVE_DAYS, EVENTS } from '../../data/events';
import { applyAction } from '../actions';
import { timedFactor } from '../departments';
import { isEventEligible } from '../events';
import { createNewGame } from '../newGame';
import { productionHoursPerDay } from '../production';
import { tick } from '../tick';
import type { GameState } from '../types';
import { run, runUntil } from './helpers';

function withPending(state: GameState, id: string): GameState {
  return produce(state, (d) => {
    d.pendingEvent = { id, day: d.day };
  });
}

describe('event', () => {
  it('minimal 15 event, masing-masing 2–3 pilihan, id unik', () => {
    expect(EVENTS.length).toBeGreaterThanOrEqual(15);
    expect(new Set(EVENTS.map((e) => e.id)).size).toBe(EVENTS.length);
    for (const e of EVENTS) {
      expect(e.options.length).toBeGreaterThanOrEqual(2);
      expect(e.options.length).toBeLessThanOrEqual(3);
    }
  });

  it('event muncul acak (penting → auto-pause) dan hanya satu menunggu', () => {
    const s = runUntil(createNewGame(4, 'A'), (x) => x.pendingEvent !== null, 1000);
    expect(s.pendingEvent).not.toBeNull();
    expect(s.log.some((e) => e.kind === 'eventOccurred' && e.important)).toBe(true);
    const id = s.pendingEvent?.id;
    expect(tick(s).pendingEvent?.id).toBe(id);
  });

  it('syarat: mogok hanya saat moral rendah; pesanan ulang butuh hubungan baik', () => {
    const s0 = createNewGame(1, 'A');
    const byId = (id: string) => EVENTS.find((e) => e.id === id);
    const threat = byId('strikeThreat');
    const loyal = byId('loyalRepeatOrder');
    if (!threat || !loyal) throw new Error('missing event');
    expect(isEventEligible(s0, threat)).toBe(false);
    const low = produce(s0, (d) => {
      for (const g of d.workforce) g.morale = 20;
    });
    expect(isEventEligible(low, threat)).toBe(true);
    expect(isEventEligible(s0, loyal)).toBe(false);
    const friend = produce(s0, (d) => {
      d.ownerRelations.samudra = 80;
    });
    expect(isEventEligible(friend, loyal)).toBe(true);
  });

  it('pilihan diterapkan: biaya, pengali sementara, pesanan ulang', () => {
    const s0 = withPending(createNewGame(1, 'A'), 'stormSeason');
    const a = applyAction(s0, { type: 'answerEvent', optionIndex: 0 });
    expect(a.pendingEvent).toBeNull();
    expect(a.company.cash).toBe(s0.company.cash - 150_000);
    expect(timedFactor(a, 'production')).toBeCloseTo(0.85);
    expect(productionHoursPerDay(a)).toBeCloseTo(productionHoursPerDay(s0) * 0.85);
    // Pengali habis setelah durasinya.
    expect(timedFactor(run(a, 15), 'production')).toBe(1);
    // Pilihan tidak ada → ditolak.
    expect(applyAction(s0, { type: 'answerEvent', optionIndex: 5 })).toBe(s0);

    const loyal = applyAction(withPending(createNewGame(1, 'A'), 'loyalRepeatOrder'), {
      type: 'answerEvent',
      optionIndex: 0,
    });
    expect(loyal.tenders.length).toBe(createNewGame(1, 'A').tenders.length + 1);
  });

  it('event yang diabaikan dijawab otomatis dengan pilihan terakhir', () => {
    const s0 = withPending(createNewGame(1, 'A'), 'materialTheft');
    const s = run(s0, EVENT_AUTO_RESOLVE_DAYS);
    expect(s.pendingEvent).toBeNull();
    expect(s.log.some((e) => e.kind === 'eventResolved' && e.params.option === 2)).toBe(true);
  });
});
