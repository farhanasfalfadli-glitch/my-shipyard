import { produce } from 'immer';
import { dayToDate, monthIndex } from './calendar';
import { advanceConstruction } from './construction';
import { rollEvents, tickModifiers } from './events';
import {
  applyDailyCosts,
  checkBankruptcy,
  checkCashWarning,
  monthNet,
  payMonthlyTax,
} from './finance';
import { checkAchievements, checkCareer, updateMissions } from './goals';
import { advanceTutorial } from './tutorial';
import { advanceResearch } from './research';
import { refreshHeadCandidates } from './heads';
import { expireHedges } from './loans';
import { addLog } from './log';
import { updateSteelPrice } from './market';
import { receiveDeliveries } from './materials';
import { allocateBerths, applyPenalties, runProduction } from './production';
import { monthlySafetyBonus } from './reputation';
import { generateWeeklyTenders, resolveExpiredTenders } from './tender';
import type { GameState } from './types';
import { recoverFacilities, rollAccident, updateWorkforce } from './workforce';

const STEEL_HISTORY_MONTHS = 24;

/** Majukan game satu hari. Fungsi murni: state lama tidak berubah. Urutan langkah tetap (determinisme). */
export function tick(state: GameState): GameState {
  // Game berakhir (bangkrut): waktu berhenti.
  if (state.gameOver) return state;
  return produce(state, (draft) => {
    draft.day += 1;
    advanceConstruction(draft);
    recoverFacilities(draft);
    receiveDeliveries(draft);
    expireHedges(draft);
    resolveExpiredTenders(draft);
    allocateBerths(draft);
    runProduction(draft);
    applyPenalties(draft);
    updateWorkforce(draft);
    rollAccident(draft);
    generateWeeklyTenders(draft);
    applyDailyCosts(draft);
    updateSteelPrice(draft);
    tickModifiers(draft);
    rollEvents(draft);
    advanceResearch(draft);
    updateMissions(draft);
    advanceTutorial(draft);
    checkAchievements(draft);
    checkCareer(draft);
    checkCashWarning(draft);
    if (draft.mode === 'career') checkBankruptcy(draft);
    if (dayToDate(draft.day).dayOfMonth === 1) {
      payMonthlyTax(draft);
      monthlySafetyBonus(draft);
      refreshHeadCandidates(draft);
      const closedMonth = monthIndex(draft.day) - 1;
      addLog(draft, 'monthEnd', { netUsd: monthNet(draft, closedMonth) });
      draft.market.steelHistory.push(draft.market.steelPrice);
      if (draft.market.steelHistory.length > STEEL_HISTORY_MONTHS)
        draft.market.steelHistory.shift();
    }
  });
}
