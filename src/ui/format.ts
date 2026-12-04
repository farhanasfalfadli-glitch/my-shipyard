import {
  dayToDate,
  type FacilityKind,
  type GameEvent,
  type Material,
  type RepairType,
  type Role,
  type ShipType,
  type StageId,
} from '../engine';
import { formatGameDate, formatMoney, formatNumber, type Lang } from '../i18n';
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
const FACILITY_KINDS: readonly FacilityKind[] = [
  'slipwayS',
  'slipwayM',
  'drydockM',
  'drydockL',
  'drydockXL',
  'cuttingWeldingShop',
  'crane50',
  'crane200',
  'warehouse',
  'headOffice',
  'substation',
  'compressor',
  'hsePost',
  'clinic',
  'canteen',
  'park',
];
const MATERIALS: readonly Material[] = ['steel', 'machinery', 'electronics', 'paint'];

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
    else if (key === 'onTime') params[key] = value === 1 ? t('project.onTime') : t('project.late');
    else if (key === 'arrivalDay' && typeof value === 'number')
      params[key] = formatGameDate(lang, dayToDate(value));
    else if (typeof value === 'number') params[key] = formatNumber(lang, value);
    else params[key] = value;
  }
  return t(`log.${event.kind}`, params);
}
