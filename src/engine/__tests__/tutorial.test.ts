import { produce } from 'immer';
import { describe, expect, it } from 'vitest';
import { TUTORIAL_FINISHED, TUTORIAL_OFF } from '../../data/tutorial';
import { applyAction } from '../actions';
import { createNewGame } from '../newGame';
import { startProject } from '../production';
import { tutorialStepDone } from '../tutorial';
import { firstTugboatTender, noEvents, richGame, run, runUntil } from './helpers';

describe('tutorial 7 langkah', () => {
  it('game baru mulai di langkah 0; save lama/dilewati = -1', () => {
    expect(createNewGame(1, 'T').tutorialStep).toBe(0);
    const skipped = applyAction(createNewGame(1, 'T'), { type: 'setTutorial', step: TUTORIAL_OFF });
    expect(skipped.tutorialStep).toBe(TUTORIAL_OFF);
    // Dilewati: tidak maju lagi meski syarat terpenuhi.
    expect(run(skipped, 30).tutorialStep).toBe(TUTORIAL_OFF);
  });

  it('menawar memajukan langkah "bid" seketika (tanpa menunggu tick)', () => {
    const s = createNewGame(1, 'T');
    const t = firstTugboatTender(s);
    expect(tutorialStepDone(s, 0)).toBe(false);
    const bid = applyAction(s, {
      type: 'bid',
      tenderId: t.id,
      priceUsd: t.referencePriceUsd,
      durationDays: t.durationDays,
    });
    expect(bid.tutorialStep).toBe(1);
  });

  it('menyerahkan kapal pertama menuntaskan semua langkah', () => {
    const s0 = noEvents(richGame());
    const t = firstTugboatTender(s0);
    const signed = produce(s0, (d) => {
      d.tenders = d.tenders.filter((x) => x.id !== t.id);
      startProject(d, t, { priceUsd: t.referencePriceUsd, durationDays: t.durationDays });
    });
    const steps: number[] = [];
    const done = runUntil(signed, (x) => {
      steps.push(x.tutorialStep);
      return x.stats.newbuildsDelivered > 0;
    });
    expect(done.tutorialStep).toBe(TUTORIAL_FINISHED);
    // Langkah hanya maju, tidak pernah mundur.
    expect(steps).toEqual([...steps].sort((a, b) => a - b));
  });

  it('langkah di luar jangkauan dianggap selesai', () => {
    expect(tutorialStepDone(createNewGame(1, 'T'), 99)).toBe(true);
  });
});
