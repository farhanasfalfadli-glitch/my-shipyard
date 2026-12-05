import { competitorById, COMPETITORS } from '../data/competitors';
import { REPAIR_ORDER, REPAIRS } from '../data/contracts';
import { FIRST_TENDER_OWNER_ID, ownerById, OWNERS } from '../data/owners';
import { SHIP_ORDER, SHIPS } from '../data/ships';
import {
  BID_DURATION_MAX_RATIO,
  BID_DURATION_MIN_RATIO,
  BID_PRICE_MAX_RATIO,
  BID_PRICE_MIN_RATIO,
  COMPETITOR_PRICE_NOISE,
  COMPETITORS_PER_TENDER_MAX,
  COMPETITORS_PER_TENDER_MIN,
  DURATION_SENSITIVITY,
  DURATION_SLACK_MAX,
  INITIAL_TENDERS,
  OWNER_RELATION_START,
  PENALTY_PER_DAY_FRACTION,
  PRICE_SENSITIVITY,
  REFERENCE_PRICE_JITTER,
  RELATION_WEIGHT,
  REPAIR_TENDER_SHARE,
  REPUTATION_WEIGHT,
  TENDER_LEVEL_LOOKAHEAD,
  TENDER_VALID_DAYS,
  TENDERS_PER_WEEK_MAX,
  TENDERS_PER_WEEK_MIN,
  LOYAL_TENDER_PRICE_BONUS,
} from '../data/tenders';
import { IMPRESSION_BID_BONUS, MAX_IMPRESSION } from '../data/facilities';
import { REGIONAL_PRESENCE_BID_BONUS, REGIONAL_PRESENCE_TENDER_WEIGHT } from '../data/locations';
import { impressionScore, tenderCountFactor, timedFactor } from './departments';
import { hasPresenceIn } from './locations';
import { isShipResearched } from './research';
import { researchBonus } from './researchEffects';
import { ownedCapableBerths } from './facilities';
import { newId } from './ids';
import { addLog } from './log';
import { startProject } from './production';
import { ownerRelation } from './relations';
import { chance, nextFloat, nextInt, nextRange, pickWeighted, sample } from './rng';
import type { Bid, ContractKind, GameState, RepairType, ShipType, Tender } from './types';

export function tenderRegion(tender: Tender) {
  return ownerById(tender.ownerId).region;
}

// ---------------------------------------------------------------- generator

function createTender(
  draft: GameState,
  kind: ContractKind,
  shipType: ShipType,
  ownerId: string,
): Tender {
  const ship = SHIPS[shipType];
  const rng = draft.rng;
  const jitter = nextRange(rng, 1 - REFERENCE_PRICE_JITTER, 1 + REFERENCE_PRICE_JITTER);
  let repairType: RepairType | null = null;
  let referencePriceUsd: number;
  let durationDays: number;
  if (kind === 'repair') {
    repairType = pickWeighted(rng, REPAIR_ORDER, () => 1);
    const repair = REPAIRS[repairType];
    durationDays = nextInt(rng, repair.minDays, repair.maxDays);
    referencePriceUsd = Math.round(
      ship.referencePriceUsd * repair.pricePerDayFraction * durationDays * jitter,
    );
  } else {
    durationDays = Math.round(ship.buildDays * nextRange(rng, 1, 1 + DURATION_SLACK_MAX));
    referencePriceUsd = Math.round(ship.referencePriceUsd * jitter);
  }
  // Event pasar (krisis kargo, regulasi emisi) menggeser harga acuan.
  referencePriceUsd = Math.max(
    1,
    Math.round(
      referencePriceUsd *
        timedFactor(draft, 'tenderPrice') *
        (1 + researchBonus(draft, 'tenderPrice')),
    ),
  );
  const competitorCount = nextInt(rng, COMPETITORS_PER_TENDER_MIN, COMPETITORS_PER_TENDER_MAX);
  const competitorBids = sample(rng, COMPETITORS, competitorCount).map((c) => ({
    competitorId: c.id,
    priceRatio: c.priceFactor + nextRange(rng, -COMPETITOR_PRICE_NOISE, COMPETITOR_PRICE_NOISE),
  }));
  return {
    id: newId(draft, 't'),
    kind,
    ownerId,
    shipType,
    repairType,
    referencePriceUsd,
    durationDays,
    penaltyPerDayUsd: Math.max(1, Math.round(referencePriceUsd * PENALTY_PER_DAY_FRACTION)),
    postedDay: draft.day,
    expiresDay: draft.day + TENDER_VALID_DAYS,
    minReputation: ship.minReputation,
    competitorBids,
    bid: null,
  };
}

function generateRandomTender(draft: GameState): Tender {
  const rng = draft.rng;
  const maxLevel = draft.progression.level + TENDER_LEVEL_LOOKAHEAD;
  const pool = SHIP_ORDER.filter((s) => SHIPS[s].unlockLevel <= maxLevel);
  const shipType = pickWeighted(rng, pool, (s) => 1 / SHIPS[s].unlockLevel);
  const kind: ContractKind = chance(rng, REPAIR_TENDER_SHARE) ? 'repair' : 'newbuild';
  // Pemilik dengan hubungan baik lebih sering membuka tender ulang.
  // Galangan di wilayah pemilik membuka akses pasar regional (brief §3.8).
  const owner = pickWeighted(
    rng,
    OWNERS,
    (o) =>
      0.5 +
      ownerRelation(draft, o.id) / 100 +
      (hasPresenceIn(draft, o.region) ? REGIONAL_PRESENCE_TENDER_WEIGHT : 0),
  );
  return createTender(draft, kind, shipType, owner.id);
}

/** Tender awal: satu tugboat New Building yang pasti bisa dikerjakan, sisanya acak. */
export function generateInitialTenders(draft: GameState): void {
  draft.tenders.push(createTender(draft, 'newbuild', 'tugboat', FIRST_TENDER_OWNER_ID));
  for (let i = 1; i < INITIAL_TENDERS; i++) draft.tenders.push(generateRandomTender(draft));
}

/** 2–4 tender baru tiap minggu (hari kelipatan 7), dikali efek Marketing/kepala/event. */
export function generateWeeklyTenders(draft: GameState): void {
  if (draft.day % 7 !== 0) return;
  const raw =
    nextInt(draft.rng, TENDERS_PER_WEEK_MIN, TENDERS_PER_WEEK_MAX) * tenderCountFactor(draft);
  // Pembulatan acak agar pecahan tetap berpengaruh rata-rata.
  const count = Math.floor(raw) + (chance(draft.rng, raw - Math.floor(raw)) ? 1 : 0);
  for (let i = 0; i < count; i++) draft.tenders.push(generateRandomTender(draft));
}

/** Pesanan ulang dari pemilik setia (event): New Building dari pemilik dengan hubungan terbaik. */
export function createLoyalTender(draft: GameState): void {
  const owner = [...OWNERS].sort(
    (a, b) => ownerRelation(draft, b.id) - ownerRelation(draft, a.id),
  )[0];
  if (!owner) return;
  const pool = SHIP_ORDER.filter((s) => SHIPS[s].unlockLevel <= draft.progression.level);
  const shipType = pickWeighted(draft.rng, pool, () => 1);
  const tender = createTender(draft, 'newbuild', shipType, owner.id);
  tender.referencePriceUsd = Math.round(tender.referencePriceUsd * LOYAL_TENDER_PRICE_BONUS);
  tender.competitorBids = tender.competitorBids.slice(0, 1);
  draft.tenders.push(tender);
}

// ---------------------------------------------------------------- penawaran

export type BidBlocker = 'reputation' | 'facility' | 'research' | 'closed';

/** Syarat minimum tender (fasilitas & reputasi). */
function requirementBlocker(
  state: GameState,
  tender: Tender,
): 'reputation' | 'facility' | 'research' | null {
  if (!isShipResearched(state, tender.shipType)) return 'research';
  if (ownedCapableBerths(state, tender.shipType).length === 0) return 'facility';
  if (state.company.reputation[tenderRegion(tender)] < tender.minReputation) return 'reputation';
  return null;
}

/** Alasan pemain tidak boleh menawar, atau `null` jika boleh. */
export function bidBlocker(state: GameState, tender: Tender): BidBlocker | null {
  if (state.day >= tender.expiresDay) return 'closed';
  return requirementBlocker(state, tender);
}

export function bidLimits(tender: Tender) {
  return {
    minPriceUsd: Math.ceil(tender.referencePriceUsd * BID_PRICE_MIN_RATIO),
    maxPriceUsd: Math.floor(tender.referencePriceUsd * BID_PRICE_MAX_RATIO),
    minDays: Math.ceil(tender.durationDays * BID_DURATION_MIN_RATIO),
    maxDays: Math.floor(tender.durationDays * BID_DURATION_MAX_RATIO),
  };
}

export function isBidWithinLimits(tender: Tender, bid: Bid): boolean {
  const l = bidLimits(tender);
  return (
    Number.isInteger(bid.priceUsd) &&
    Number.isInteger(bid.durationDays) &&
    bid.priceUsd >= l.minPriceUsd &&
    bid.priceUsd <= l.maxPriceUsd &&
    bid.durationDays >= l.minDays &&
    bid.durationDays <= l.maxDays
  );
}

function priceScore(priceRatio: number): number {
  return Math.exp(-PRICE_SENSITIVITY * (priceRatio - 1));
}

function reputationScore(reputation: number): number {
  return 1 + (REPUTATION_WEIGHT * reputation) / 100;
}

function competitorScores(tender: Tender): { competitorId: string; score: number }[] {
  const region = tenderRegion(tender);
  return tender.competitorBids.map((b) => ({
    competitorId: b.competitorId,
    score:
      priceScore(b.priceRatio) * reputationScore(competitorById(b.competitorId).reputation[region]),
  }));
}

/**
 * Peluang menang (logit multinomial): skor pemain ÷ (skor pemain + Σ skor pesaing).
 * Skor = harga (makin murah makin tinggi) × durasi (makin cepat makin tinggi) × reputasi wilayah × hubungan pemilik.
 */
export function winChance(state: GameState, tender: Tender, bid: Bid): number {
  const player =
    priceScore(bid.priceUsd / tender.referencePriceUsd) *
    Math.exp(-DURATION_SENSITIVITY * (bid.durationDays / tender.durationDays - 1)) *
    reputationScore(state.company.reputation[tenderRegion(tender)]) *
    (1 + (RELATION_WEIGHT * (ownerRelation(state, tender.ownerId) - OWNER_RELATION_START)) / 100) *
    (hasPresenceIn(state, tenderRegion(tender)) ? 1 + REGIONAL_PRESENCE_BID_BONUS : 1) *
    (1 + (impressionScore(state) / MAX_IMPRESSION) * IMPRESSION_BID_BONUS);
  const others = competitorScores(tender).reduce((sum, c) => sum + c.score, 0);
  return player / (player + others);
}

/** Tutup tender yang habis masa berlakunya; umumkan pemenang untuk tender yang ditawar pemain. */
export function resolveExpiredTenders(draft: GameState): void {
  const expired = draft.tenders.filter((t) => t.expiresDay <= draft.day);
  if (expired.length === 0) return;
  draft.tenders = draft.tenders.filter((t) => t.expiresDay > draft.day);
  for (const tender of expired) {
    const bid = tender.bid;
    if (!bid) continue;
    const owner = ownerById(tender.ownerId).name;
    // Syarat dicek ulang: bisa berubah sejak penawaran dikirim.
    const won =
      requirementBlocker(draft, tender) === null &&
      nextFloat(draft.rng) < winChance(draft, tender, bid);
    if (won) {
      draft.stats.tendersWon += 1;
      startProject(draft, tender, bid);
      addLog(
        draft,
        'tenderWon',
        { shipType: tender.shipType, owner, valueUsd: bid.priceUsd },
        true,
      );
    } else {
      const best = competitorScores(tender).reduce((a, b) => (b.score > a.score ? b : a));
      const stats = draft.competitors.find((c) => c.id === best.competitorId);
      if (stats) stats.wins += 1;
      addLog(
        draft,
        'tenderLost',
        { shipType: tender.shipType, owner, competitor: competitorById(best.competitorId).name },
        true,
      );
    }
  }
}
