import { DEPARTMENT_ORDER, type DepartmentEffect } from '../data/departments';
import { EVENTS, type EventEffect, type EventId } from '../data/events';
import { FACILITIES } from '../data/facilities';
import { ACHIEVEMENTS, CAREER_GOALS, MISSION_TEMPLATES } from '../data/goals';
import { LOCATION_ORDER, LOCATIONS } from '../data/locations';
import { RESEARCH, type ResearchEffect } from '../data/research';
import {
  dayToDate,
  type FacilityKind,
  type GameEvent,
  type Material,
  type RepairType,
  type Role,
  type ShipType,
  type StageId,
  type TimedModifierKey,
} from '../engine';
import {
  formatDecimal,
  formatGameDate,
  formatMoney,
  formatNumber,
  formatPercent,
  type Lang,
} from '../i18n';
import type { Translate } from '../i18n/langStore';

const ROLES: readonly Role[] = [
  'welder',
  'fitter',
  'electrician',
  'painter',
  'engineer',
  'projectManager',
  'qaqc',
  'hseOfficer',
];
const SHIPS: readonly ShipType[] = [
  'tugboat',
  'crewBoat',
  'osv',
  'generalCargo',
  'tanker',
  'bulkCarrier',
  'container',
  'lngCarrier',
];
const STAGES: readonly StageId[] = [
  'steelCutting',
  'keelLaying',
  'launching',
  'outfitting',
  'seaTrial',
  'repairWork',
];
const FACILITY_KINDS = Object.keys(FACILITIES) as FacilityKind[];
const MATERIALS: readonly Material[] = ['steel', 'machinery', 'electronics', 'paint'];
const EVENT_IDS: readonly EventId[] = EVENTS.map((e) => e.id);
const MISSION_KINDS = MISSION_TEMPLATES.map((m) => m.kind);
const ACHIEVEMENT_IDS = ACHIEVEMENTS.map((a) => a.id);
const CAREER_IDS = CAREER_GOALS.map((g) => g.id);
const RESEARCH_IDS = RESEARCH.map((r) => r.id);

function isOneOf<T extends string>(list: readonly T[], value: unknown): value is T {
  return typeof value === 'string' && (list as readonly string[]).includes(value);
}

export const roleLabel = (t: Translate, role: Role) => t(`role.${role}`);
export const shipLabel = (t: Translate, ship: ShipType) => t(`ship.${ship}`);
export const stageLabel = (t: Translate, stage: StageId) => t(`stage.${stage}`);
export const materialLabel = (t: Translate, material: Material) => t(`material.${material}`);
export const repairLabel = (t: Translate, repair: RepairType) => t(`repair.${repair}`);
export const unitLabel = (t: Translate, material: Material) =>
  material === 'steel' ? t('unit.steel') : t('unit.other');

/** Ubah parameter log menjadi teks yang diterjemahkan. */
export function formatLogEntry(t: Translate, lang: Lang, event: GameEvent): string {
  const params: Record<string, string | number> = {};
  for (const [key, value] of Object.entries(event.params)) {
    if (key.endsWith('Usd') && typeof value === 'number') params[key] = formatMoney(lang, value);
    else if (key === 'role' && isOneOf(ROLES, value)) params[key] = roleLabel(t, value);
    else if (key === 'shipType' && isOneOf(SHIPS, value)) params[key] = shipLabel(t, value);
    else if (key === 'stage' && isOneOf(STAGES, value)) params[key] = stageLabel(t, value);
    else if (key === 'material' && isOneOf(MATERIALS, value)) params[key] = materialLabel(t, value);
    else if (key === 'facility' && isOneOf(FACILITY_KINDS, value))
      params[key] = t(`facility.${value}`);
    else if (key === 'department' && isOneOf(DEPARTMENT_ORDER, value))
      params[key] = t(`dept.${value}`);
    else if (key === 'event' && isOneOf(EVENT_IDS, value)) params[key] = t(`event.${value}.title`);
    else if (key === 'mission' && isOneOf(MISSION_KINDS, value))
      params[key] = t(`mission.name.${value}`);
    else if (key === 'achievement' && isOneOf(ACHIEVEMENT_IDS, value))
      params[key] = t(`achievement.${value}.title`);
    else if (key === 'goal' && isOneOf(CAREER_IDS, value)) params[key] = t(`career.goal.${value}`);
    else if (key === 'research' && isOneOf(RESEARCH_IDS, value))
      params[key] = t(`research.${value}`);
    else if (key === 'location' && isOneOf(LOCATION_ORDER, value))
      params[key] = LOCATIONS[value].name;
    else if (key === 'onTime') params[key] = value === 1 ? t('project.onTime') : t('project.late');
    else if (key === 'arrivalDay' && typeof value === 'number')
      params[key] = formatGameDate(lang, dayToDate(value));
    else if (typeof value === 'number') params[key] = formatNumber(lang, value);
    else params[key] = value;
  }
  return t(`log.${event.kind}`, params);
}

/** Nilai efek departemen sebagai teks (mis. `×1,05`, `15%`, `16 petak`). */
export function departmentValueText(
  t: Translate,
  lang: Lang,
  effect: DepartmentEffect,
  value: number,
): string {
  switch (effect) {
    case 'defectChance':
      return formatPercent(lang, value);
    case 'logisticsRange':
      return value === 0 ? t('dept.noRange') : t('dept.tiles', { count: value });
    case 'trainingRate':
      return t('dept.perDay', { value: formatPercent(lang, value, 1, true) });
    case 'interestDelta':
      return formatPercent(lang, value, 1, true);
    case 'moraleBonus':
      return value > 0 ? `+${formatNumber(lang, value)}` : formatNumber(lang, value);
    default:
      return t('dept.multiplier', { value: formatDecimal(lang, value) });
  }
}

export type ModifierKey =
  'production' | 'wages' | 'defect' | 'accident' | 'materialPrice' | 'morale' | 'tenderCount';

/** Daftar efek relatif (sifat kepala, fokus): `{production: 0.05}` → `Produksi +5%`. */
export function modifierList(
  t: Translate,
  lang: Lang,
  effects: Partial<Record<ModifierKey, number>>,
): string {
  const parts = Object.entries(effects)
    .filter((entry): entry is [ModifierKey, number] => entry[1] !== 0)
    .map(([key, value]) =>
      t(`mod.${key}`, {
        value:
          key === 'morale'
            ? value > 0
              ? `+${formatNumber(lang, value)}`
              : formatNumber(lang, value)
            : formatPercent(lang, value, 1, true),
      }),
    );
  return parts.length > 0 ? parts.join(' · ') : t('mod.none');
}

const factorText = (lang: Lang, factor: number) => formatPercent(lang, factor - 1, 1, true);
const signed = (lang: Lang, n: number) =>
  n > 0 ? `+${formatNumber(lang, n)}` : formatNumber(lang, n);
const signedMoney = (lang: Lang, usd: number) =>
  usd > 0 ? `+${formatMoney(lang, usd)}` : formatMoney(lang, usd);

const MODIFIER_LABEL: Record<
  TimedModifierKey,
  'mod.production' | 'mod.tenderCount' | 'mod.tenderPrice' | 'mod.materialPrice' | 'mod.accident'
> = {
  production: 'mod.production',
  tenderCount: 'mod.tenderCount',
  tenderPrice: 'mod.tenderPrice',
  materialPrice: 'mod.materialPrice',
  accident: 'mod.accident',
};

/** Teks satu efek pilihan event. */
export function eventEffectText(t: Translate, lang: Lang, effect: EventEffect): string {
  switch (effect.type) {
    case 'cash':
      return t('effect.cash', { value: signedMoney(lang, effect.usd) });
    case 'cashPerWorker':
      return t('effect.cashPerWorker', { value: signedMoney(lang, effect.usd) });
    case 'reputation':
      return t('effect.reputation', {
        region:
          effect.region === 'all'
            ? t('effect.reputationAll')
            : effect.region === 'hq'
              ? t('effect.reputationHq')
              : t(`region.${effect.region}`),
        value: signed(lang, effect.delta),
      });
    case 'morale':
      return t('effect.morale', { value: signed(lang, effect.delta) });
    case 'steelPrice':
      return t('effect.steelPrice', { value: factorText(lang, effect.factor) });
    case 'modifier':
      return t('effect.modifier', {
        what: t(MODIFIER_LABEL[effect.key], { value: factorText(lang, effect.factor) }),
        days: effect.days,
      });
    case 'berthDown':
      return t('effect.berthDown', { days: effect.days });
    case 'strike':
      return t('effect.strike', { days: effect.days });
    case 'loyalTender':
      return t('effect.loyalTender');
    case 'workers':
      return t('effect.workers', { count: effect.count, role: roleLabel(t, effect.role) });
    case 'inventory':
      return t('effect.inventory', {
        quantity: formatNumber(lang, effect.quantity),
        unit: unitLabel(t, effect.material),
        material: materialLabel(t, effect.material),
      });
    case 'inventoryLoss':
      return t('effect.inventoryLoss', {
        percent: formatPercent(lang, effect.fraction, 0),
        material: materialLabel(t, effect.material),
      });
  }
}

/** Daftar efek riset sebagai teks, mis. `Produksi +5% · Gaji −3%`. */
export function researchEffectList(t: Translate, lang: Lang, effect: ResearchEffect): string {
  const parts: string[] = [];
  const pct = (v: number) => formatPercent(lang, v, 1, true);
  const simple = [
    'production',
    'materialUse',
    'materialPrice',
    'tenderPrice',
    'tenderCount',
    'accident',
    'defect',
    'wages',
    'training',
  ] as const;
  for (const key of simple) {
    const value = effect[key];
    if (value !== undefined) parts.push(t(`research.effect.${key}`, { value: pct(value) }));
  }
  if (effect.morale !== undefined)
    parts.push(t('research.effect.morale', { value: `+${formatNumber(lang, effect.morale)}` }));
  for (const [stage, value] of Object.entries(effect.stageSpeed ?? {})) {
    if (isOneOf(STAGES, stage))
      parts.push(t('research.effect.stage', { stage: stageLabel(t, stage), value: pct(value) }));
  }
  if (effect.unlockShip)
    parts.push(t('research.effect.unlockShip', { ship: shipLabel(t, effect.unlockShip) }));
  return parts.join(' · ');
}
