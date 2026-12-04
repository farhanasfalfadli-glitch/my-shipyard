import { SAFE_DAYS_FOR_BONUS, SAFE_MONTH_BONUS } from '../data/finance';
import { STARTING_LOCATION } from '../data/economy';
import { LOCATIONS } from '../data/locations';
import type { GameState, Region } from './types';

const REGIONS: readonly Region[] = ['asia', 'europe', 'americas'];

/** Wilayah kantor pusat (lokasi pertama). */
export function headquartersRegion(state: GameState): Region {
  return LOCATIONS[state.locations[0] ?? STARTING_LOCATION].region;
}

/** Ubah reputasi (dibatasi 0–100). `hq` = wilayah kantor pusat. */
export function changeReputation(
  draft: GameState,
  region: Region | 'all' | 'hq',
  delta: number,
): void {
  const targets: readonly Region[] =
    region === 'all' ? REGIONS : [region === 'hq' ? headquartersRegion(draft) : region];
  for (const r of targets) {
    draft.company.reputation[r] = Math.min(
      100,
      Math.max(0, Math.round(draft.company.reputation[r] + delta)),
    );
  }
}

/** Bonus bulanan: tanpa kecelakaan selama N hari & ada proyek berjalan → reputasi wilayah HQ naik. */
export function monthlySafetyBonus(draft: GameState): void {
  const active = draft.projects.some((p) => p.status === 'active');
  const safeSince = draft.lastAccidentDay ?? 0;
  if (active && draft.day - safeSince >= SAFE_DAYS_FOR_BONUS) {
    changeReputation(draft, 'hq', SAFE_MONTH_BONUS);
  }
}
