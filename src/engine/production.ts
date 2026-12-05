import {
  DELIVERED_PROJECTS_KEPT,
  HOURS_PER_WORKER_DAY,
  NEWBUILD_SIGNING_PAYMENT,
  NEWBUILD_STAGES,
  PENALTY_CAP_FRACTION,
  PRODUCTION_ROLES,
  REPAIR_STAGES,
  REPAIR_UPFRONT_PAYMENT,
  REPAIRS,
  SKILL_BASE,
  SKILL_STEP,
  VARIATION_CHANCE,
  VARIATION_EXTRA_HOURS_MAX,
  VARIATION_EXTRA_HOURS_MIN,
  VARIATION_PRICE_PREMIUM,
  VARIATION_TRIGGER_PROGRESS,
  type StageData,
} from '../data/contracts';
import { STARTING_LOCATION } from '../data/economy';
import { LOCATIONS } from '../data/locations';
import { XP_STAGE } from '../data/progression';
import { ownerById } from '../data/owners';
import { SHIPS } from '../data/ships';
import {
  REPUTATION_DEFECT,
  REPUTATION_LATE,
  REPUTATION_ON_TIME,
  WARRANTY_CLAIM_FRACTION,
} from '../data/finance';
import { OWNER_RELATION_LATE, OWNER_RELATION_ON_TIME } from '../data/tenders';
import {
  defectChance,
  departmentValue,
  materialUseFactor,
  productionFactor,
  stageFactor,
} from './departments';
import { berthRank, capableBerths, ownedCapableBerths } from './facilities';
import { postTransaction } from './finance';
import { newId } from './ids';
import { addLog } from './log';
import { yardProductionMultiplier } from './map';
import { chance, nextRange } from './rng';
import { ownerRelation } from './relations';
import { changeReputation } from './reputation';
import { workforceFactor } from './workforce';
import { addXp, deliveryXp } from './progression';
import type { Bid, GameState, LocationId, Material, Project, Tender } from './types';

const EPS = 1e-6;
const MATERIALS: readonly Material[] = ['steel', 'machinery', 'electronics', 'paint'];

export function stagesOf(project: Pick<Project, 'kind'>): readonly StageData[] {
  return project.kind === 'newbuild' ? NEWBUILD_STAGES : REPAIR_STAGES;
}

export function currentStage(project: Project): StageData | undefined {
  return stagesOf(project)[project.stageIndex];
}

/** Progres total proyek 0–1. */
export function projectProgress(project: Project): number {
  if (project.status === 'delivered') return 1;
  const stages = stagesOf(project);
  let done = 0;
  for (let i = 0; i < project.stageIndex; i++) done += stages[i]?.share ?? 0;
  const stage = stages[project.stageIndex];
  if (stage) done += project.stageHoursDone / project.totalHours;
  return Math.min(1, done);
}

function stageMaterialNeed(project: Project, stage: StageData, material: Material): number {
  return project.materials[material] * (stage.materialShare[material] ?? 0);
}

/** Material yang masih dibutuhkan proyek sampai selesai. */
export function remainingMaterials(project: Project): Record<Material, number> {
  const result: Record<Material, number> = { steel: 0, machinery: 0, electronics: 0, paint: 0 };
  if (project.status === 'delivered') return result;
  const stages = stagesOf(project);
  stages.forEach((stage, index) => {
    if (index < project.stageIndex) return;
    const stageHours = stage.share * project.totalHours;
    const doneFraction =
      index === project.stageIndex && stageHours > 0 ? project.stageHoursDone / stageHours : 0;
    for (const m of MATERIALS)
      result[m] += stageMaterialNeed(project, stage, m) * (1 - doneFraction);
  });
  return result;
}

/** Kekurangan material semua proyek aktif setelah stok + pesanan di jalan (dibulatkan ke atas). */
export function materialShortfall(state: GameState): Record<Material, number> {
  const result: Record<Material, number> = { steel: 0, machinery: 0, electronics: 0, paint: 0 };
  // Estimasi lemah = pemakaian aktual lebih boros (departemen Estimating).
  const use = materialUseFactor(state);
  for (const project of state.projects) {
    const need = remainingMaterials(project);
    for (const m of MATERIALS) result[m] += need[m] * use;
  }
  for (const m of MATERIALS) {
    const incoming = state.materialOrders
      .filter((o) => o.material === m)
      .reduce((sum, o) => sum + o.quantity, 0);
    result[m] = Math.max(0, Math.ceil(result[m] - state.inventory[m] - incoming - EPS));
  }
  return result;
}

// ---------------------------------------------------------------- kontrak

/** Tanda tangan kontrak dari tender yang dimenangkan. */
export function startProject(draft: GameState, tender: Tender, bid: Bid): void {
  const ship = SHIPS[tender.shipType];
  let totalHours: number;
  const materials: Record<Material, number> = { steel: 0, machinery: 0, electronics: 0, paint: 0 };
  if (tender.kind === 'repair' && tender.repairType) {
    const repair = REPAIRS[tender.repairType];
    totalHours = repair.hoursPerDay * tender.durationDays;
    for (const m of MATERIALS)
      materials[m] = (repair.materialsPerDay[m] ?? 0) * tender.durationDays;
  } else {
    totalHours = ship.manHours;
    Object.assign(materials, ship.materials);
  }
  const project: Project = {
    id: newId(draft, 'p'),
    kind: tender.kind,
    locationId: projectLocation(draft, tender),
    ownerId: tender.ownerId,
    shipType: tender.shipType,
    repairType: tender.repairType,
    contractValueUsd: bid.priceUsd,
    paidUsd: 0,
    signedDay: draft.day,
    deadlineDay: draft.day + bid.durationDays,
    penaltyPerDayUsd: tender.penaltyPerDayUsd,
    penaltyPaidUsd: 0,
    totalHours,
    materials,
    stageIndex: 0,
    stageHoursDone: 0,
    berthId: null,
    blocked: null,
    status: 'active',
    deliveredDay: null,
    lateNotified: false,
    variationRolled: false,
    variation: null,
  };
  draft.projects.push(project);
  const upfront = tender.kind === 'repair' ? REPAIR_UPFRONT_PAYMENT : NEWBUILD_SIGNING_PAYMENT;
  receivePayment(draft, project, Math.round(bid.priceUsd * upfront));
}

function receivePayment(draft: GameState, project: Project, amount: number): void {
  if (amount <= 0) return;
  project.paidUsd += amount;
  draft.stats.revenueUsd += amount;
  postTransaction(draft, 'contractPayment', amount);
}

/**
 * Lokasi pengerjaan: galangan yang punya slipway/dock cukup besar, utamakan wilayah pemilik kapal,
 * lalu yang paling sedikit proyek aktifnya, lalu urutan kepemilikan (kantor pusat dulu).
 */
export function projectLocation(state: GameState, tender: Tender): LocationId {
  const region = ownerById(tender.ownerId).region;
  const owned = ownedCapableBerths(state, tender.shipType);
  const candidates = state.locations.filter((loc) => owned.some((f) => f.locationId === loc));
  const load = (loc: LocationId) =>
    state.projects.filter((p) => p.status === 'active' && p.locationId === loc).length;
  const best = [...candidates].sort(
    (a, b) =>
      Number(LOCATIONS[b].region === region) - Number(LOCATIONS[a].region === region) ||
      load(a) - load(b) ||
      state.locations.indexOf(a) - state.locations.indexOf(b),
  )[0];
  return best ?? state.locations[0] ?? STARTING_LOCATION;
}

// ---------------------------------------------------------------- dock / slipway

/** Beri slipway/dock ke proyek yang membutuhkannya; lepaskan yang tidak butuh lagi. */
export function allocateBerths(draft: GameState): void {
  for (const project of draft.projects) {
    if (project.status !== 'active' || !currentStage(project)?.needsBerth) project.berthId = null;
  }
  // Repair dulu (pendek, terikat dock), lalu urut tanggal kontrak.
  const waiting = draft.projects
    .filter((p) => p.status === 'active' && p.berthId === null && currentStage(p)?.needsBerth)
    .sort((a, b) => (a.kind === b.kind ? a.signedDay - b.signedDay : a.kind === 'repair' ? -1 : 1));
  for (const project of waiting) {
    const used = new Set(draft.projects.map((p) => p.berthId));
    const free = capableBerths(draft, project.shipType)
      .filter((f) => f.locationId === project.locationId && !used.has(f.id))
      .sort((a, b) => berthRank(a) - berthRank(b));
    const berth = free[0];
    if (berth) project.berthId = berth.id;
  }
}

// ---------------------------------------------------------------- produksi harian

function skillFactor(skill: number): number {
  return SKILL_BASE + SKILL_STEP * skill;
}

/**
 * Jam-orang produksi tersedia per hari:
 * pekerja produksi × 8 jam × skill × produktivitas lokasi × efisiensi galangan (utilitas, crane, bengkel)
 * × departemen/kebijakan/event/logistik × moral & lembur (0 saat mogok). Faktor tahap diterapkan per proyek.
 */
export function productionHoursPerDay(
  state: GameState,
  locationId: LocationId | undefined = state.locations[0],
): number {
  return (
    workforceHoursPerDay(state, locationId) *
    yardProductionMultiplier(state, locationId) *
    productionFactor(state, locationId) *
    workforceFactor(state)
  );
}

function workforceHoursPerDay(state: GameState, locationId: LocationId | undefined): number {
  const roles: readonly string[] = PRODUCTION_ROLES;
  return state.workforce
    .filter((g) => g.locationId === locationId && roles.includes(g.role))
    .reduce(
      (sum, g) =>
        sum +
        g.count *
          HOURS_PER_WORKER_DAY *
          skillFactor(g.skill) *
          LOCATIONS[g.locationId].productivity,
      0,
    );
}

function plannedHoursPerDay(project: Project): number {
  return project.totalHours / Math.max(1, project.deadlineDay - project.signedDay);
}

function setBlocked(draft: GameState, project: Project, reason: Project['blocked']): void {
  if (reason !== null && project.blocked !== reason) {
    addLog(
      draft,
      reason === 'berth' ? 'berthWaiting' : 'materialShortage',
      { shipType: project.shipType, project: project.id },
      reason === 'material',
    );
  }
  project.blocked = reason;
}

function completeStage(draft: GameState, project: Project, stage: StageData): void {
  const stages = stagesOf(project);
  const isLast = project.stageIndex === stages.length - 1;
  const payment = isLast
    ? project.contractValueUsd - project.paidUsd
    : Math.round(project.contractValueUsd * stage.payment);
  receivePayment(draft, project, payment);
  project.stageIndex += 1;
  project.stageHoursDone = 0;
  if (isLast) {
    deliver(draft, project);
  } else {
    if (project.kind === 'newbuild') addXp(draft, XP_STAGE);
    addLog(draft, 'stageCompleted', {
      shipType: project.shipType,
      stage: stage.id,
      amountUsd: payment,
    });
  }
}

function deliver(draft: GameState, project: Project): void {
  project.status = 'delivered';
  project.deliveredDay = draft.day;
  project.berthId = null;
  project.blocked = null;
  const onTime = draft.day <= project.deadlineDay;
  const stats = draft.stats;
  if (project.kind === 'newbuild') {
    stats.newbuildsDelivered += 1;
    stats.shipsDelivered[project.shipType] = (stats.shipsDelivered[project.shipType] ?? 0) + 1;
  } else {
    stats.repairsDelivered += 1;
  }
  if (onTime) stats.onTimeDeliveries += 1;
  addXp(draft, deliveryXp(project.contractValueUsd, onTime));
  const relation = ownerRelation(draft, project.ownerId);
  const delta = onTime ? OWNER_RELATION_ON_TIME : OWNER_RELATION_LATE;
  draft.ownerRelations[project.ownerId] = Math.min(100, Math.max(0, relation + delta));
  const region = ownerById(project.ownerId).region;
  changeReputation(draft, region, onTime ? REPUTATION_ON_TIME : REPUTATION_LATE);
  // QA/QC: cacat yang lolos → klaim garansi & reputasi turun (brief §3.2).
  if (chance(draft.rng, defectChance(draft))) {
    const claim = Math.round(
      project.contractValueUsd * WARRANTY_CLAIM_FRACTION * departmentValue(draft, 'legal'),
    );
    postTransaction(draft, 'penalty', -claim);
    changeReputation(draft, region, REPUTATION_DEFECT);
    addLog(draft, 'defect', { shipType: project.shipType, claimUsd: claim }, true);
  }
  addLog(
    draft,
    'projectDelivered',
    {
      shipType: project.shipType,
      owner: ownerById(project.ownerId).name,
      valueUsd: project.contractValueUsd,
      onTime: onTime ? 1 : 0,
    },
    true,
  );
}

function maybeOfferVariation(draft: GameState, project: Project): void {
  if (project.kind !== 'repair' || project.variationRolled) return;
  if (projectProgress(project) < VARIATION_TRIGGER_PROGRESS) return;
  project.variationRolled = true;
  if (!chance(draft.rng, VARIATION_CHANCE)) return;
  const extraHours = Math.round(
    project.totalHours * nextRange(draft.rng, VARIATION_EXTRA_HOURS_MIN, VARIATION_EXTRA_HOURS_MAX),
  );
  const ratePerHour = project.contractValueUsd / project.totalHours;
  project.variation = {
    extraHours,
    priceUsd: Math.round(extraHours * ratePerHour * VARIATION_PRICE_PREMIUM),
    status: 'offered',
  };
  addLog(
    draft,
    'variationOffered',
    { shipType: project.shipType, priceUsd: project.variation.priceUsd },
    true,
  );
}

/** Kerjakan `hours` jam pada proyek; berhenti jika butuh dock atau material habis. */
function workOn(draft: GameState, project: Project, hours: number): void {
  let left = hours;
  while (left > EPS && project.status === 'active') {
    const stage = currentStage(project);
    if (!stage) return;
    if (stage.needsBerth && project.berthId === null) {
      setBlocked(draft, project, 'berth');
      return;
    }
    const stageHours = stage.share * project.totalHours;
    // Departemen tahap ini mempercepat/memperlambat: 1 jam kerja = `speed` jam progres.
    const speed = stageFactor(draft, stage.id, project.kind === 'newbuild');
    const use = materialUseFactor(draft);
    const wanted = Math.min(left * speed, stageHours - project.stageHoursDone);
    let feasible = wanted;
    for (const m of MATERIALS) {
      const need = stageMaterialNeed(project, stage, m);
      if (need <= 0) continue;
      const perHour = (need * use) / stageHours;
      feasible = Math.min(feasible, draft.inventory[m] / perHour);
    }
    feasible = Math.max(0, feasible);
    for (const m of MATERIALS) {
      const need = stageMaterialNeed(project, stage, m);
      if (need > 0) {
        draft.inventory[m] = Math.max(
          0,
          draft.inventory[m] - ((need * use) / stageHours) * feasible,
        );
      }
    }
    project.stageHoursDone += feasible;
    left -= feasible / speed;
    if (project.stageHoursDone >= stageHours - EPS) {
      completeStage(draft, project, stage);
      // Tahap berikutnya mungkin butuh dock: tunggu alokasi besok.
      const next = currentStage(project);
      if (next?.needsBerth && project.berthId === null) return;
      if (!next?.needsBerth) project.berthId = null;
      continue;
    }
    if (feasible < wanted - EPS) {
      setBlocked(draft, project, 'material');
      return;
    }
  }
  if (project.status === 'active') setBlocked(draft, project, null);
}

/** Bagi jam kerja harian ke proyek aktif sebanding kebutuhan rencananya. */
export function runProduction(draft: GameState): void {
  const active = draft.projects.filter((p) => p.status === 'active');
  if (active.length > 0) {
    const down = new Set(draft.facilities.filter((f) => f.downDays > 0).map((f) => f.id));
    const workable = active.filter(
      (p) => !(currentStage(p)?.needsBerth && (p.berthId === null || down.has(p.berthId))),
    );
    for (const p of active) {
      if (!workable.includes(p)) setBlocked(draft, p, 'berth');
    }
    // Tiap lokasi membagi jam kerjanya sendiri ke proyek di lokasi itu.
    for (const loc of draft.locations) {
      const here = workable.filter((p) => p.locationId === loc);
      if (here.length === 0) continue;
      const totalPlanned = here.reduce((sum, p) => sum + plannedHoursPerDay(p), 0);
      const available = productionHoursPerDay(draft, loc);
      for (const project of here) {
        workOn(draft, project, (available * plannedHoursPerDay(project)) / totalPlanned);
        maybeOfferVariation(draft, project);
      }
    }
  }
  const delivered = draft.projects.filter((p) => p.status === 'delivered');
  if (delivered.length > DELIVERED_PROJECTS_KEPT) {
    const drop = new Set(delivered.slice(0, delivered.length - DELIVERED_PROJECTS_KEPT));
    draft.projects = draft.projects.filter((p) => !drop.has(p));
  }
}

/** Penalti harian untuk proyek yang melewati tenggat (dibatasi % nilai kontrak). */
export function applyPenalties(draft: GameState): void {
  for (const project of draft.projects) {
    if (project.status !== 'active' || draft.day <= project.deadlineDay) continue;
    if (!project.lateNotified) {
      project.lateNotified = true;
      addLog(
        draft,
        'projectLate',
        { shipType: project.shipType, penaltyUsd: project.penaltyPerDayUsd },
        true,
      );
    }
    const cap = Math.round(project.contractValueUsd * PENALTY_CAP_FRACTION);
    const daily = Math.round(project.penaltyPerDayUsd * departmentValue(draft, 'legal'));
    const penalty = Math.min(daily, cap - project.penaltyPaidUsd);
    if (penalty > 0) {
      project.penaltyPaidUsd += penalty;
      postTransaction(draft, 'penalty', -penalty);
    }
  }
}
