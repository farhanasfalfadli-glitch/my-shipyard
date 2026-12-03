import { formatMoney, type Lang } from '../i18n';
import type { Translate } from '../i18n/langStore';
import type { GameEvent, Role } from '../engine';

const ROLE_KEYS: Record<Role, `role.${Role}`> = {
  welder: 'role.welder',
  fitter: 'role.fitter',
  electrician: 'role.electrician',
  painter: 'role.painter',
  engineer: 'role.engineer',
  projectManager: 'role.projectManager',
  qaqc: 'role.qaqc',
  hseOfficer: 'role.hseOfficer',
};

function isRole(value: string): value is Role {
  return value in ROLE_KEYS;
}

/** Ubah parameter log menjadi teks: `*Usd` → uang, `role` → nama peran terjemahan. */
export function formatLogEntry(t: Translate, lang: Lang, event: GameEvent): string {
  const params: Record<string, string | number> = {};
  for (const [key, value] of Object.entries(event.params)) {
    if (key.endsWith('Usd') && typeof value === 'number') {
      params[key] = formatMoney(lang, value);
    } else if (key === 'role' && typeof value === 'string' && isRole(value)) {
      params[key] = t(ROLE_KEYS[value]);
    } else {
      params[key] = value;
    }
  }
  return t(`log.${event.kind}`, params);
}

export function roleLabel(t: Translate, role: Role): string {
  return t(ROLE_KEYS[role]);
}
