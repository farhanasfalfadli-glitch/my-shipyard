import { produce } from 'immer';
import { dayToDate, monthIndex } from './calendar';
import { applyDailyCosts, checkCashWarning, monthNet } from './finance';
import { addLog } from './log';
import { updateSteelPrice } from './market';
import { receiveDeliveries } from './materials';
import { allocateBerths, applyPenalties, runProduction } from './production';
import { generateWeeklyTenders, resolveExpiredTenders } from './tender';
import type { GameState } from './types';

/** Majukan game satu hari. Fungsi murni: state lama tidak berubah. Urutan langkah tetap (determinisme). */
export function tick(state: GameState): GameState {
  return produce(state, (draft) => {
    draft.day += 1;
    receiveDeliveries(draft);
    resolveExpiredTenders(draft);
    allocateBerths(draft);
    runProduction(draft);
    applyPenalties(draft);
    generateWeeklyTenders(draft);
    applyDailyCosts(draft);
    updateSteelPrice(draft);
    checkCashWarning(draft);
    if (dayToDate(draft.day).dayOfMonth === 1) {
      const closedMonth = monthIndex(draft.day) - 1;
      addLog(draft, 'monthEnd', { netUsd: monthNet(draft, closedMonth) });
    }
  });
}
