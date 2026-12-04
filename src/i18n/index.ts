import id from './id.json';
import en from './en.json';

export type Lang = 'id' | 'en';
export const LANGS: readonly Lang[] = ['id', 'en'];
export const DEFAULT_LANG: Lang = 'id';

export type MessageKey = keyof typeof id;
type Dictionary = Record<MessageKey, string>;

// `satisfies` memaksa en.json punya semua kunci yang ada di id.json.
const dictionaries: Record<Lang, Dictionary> = { id, en: en satisfies Dictionary };

export function isLang(value: unknown): value is Lang {
  return value === 'id' || value === 'en';
}

export function t(
  lang: Lang,
  key: MessageKey,
  params: Readonly<Record<string, string | number>> = {},
): string {
  const template = dictionaries[lang][key];
  return template.replace(/\{(\w+)\}/g, (match, name: string) => {
    const value = params[name];
    return value === undefined ? match : String(value);
  });
}

const LOCALES: Record<Lang, string> = { id: 'id-ID', en: 'en-US' };

const SCALES: Record<Lang, readonly { min: number; suffix: string }[]> = {
  id: [
    { min: 1e12, suffix: ' T' },
    { min: 1e9, suffix: ' M' },
    { min: 1e6, suffix: ' jt' },
    { min: 1e3, suffix: ' rb' },
  ],
  en: [
    { min: 1e12, suffix: 'T' },
    { min: 1e9, suffix: 'B' },
    { min: 1e6, suffix: 'M' },
    { min: 1e3, suffix: 'K' },
  ],
};

/** Format uang ringkas: `USD 12,5 jt` (id) / `USD 12.5M` (en). Input = USD bilangan bulat. */
export function formatMoney(lang: Lang, usd: number): string {
  const sign = usd < 0 ? '-' : '';
  const abs = Math.abs(usd);
  const scale = SCALES[lang].find((s) => abs >= s.min);
  const value = scale ? abs / scale.min : abs;
  const number = new Intl.NumberFormat(LOCALES[lang], {
    maximumFractionDigits: scale ? 1 : 0,
  }).format(value);
  return `${sign}USD ${number}${scale ? scale.suffix : ''}`;
}

/** Tanggal game, mis. `1 Jan 2027` / `Jan 1, 2027`. */
export function formatGameDate(
  lang: Lang,
  date: { year: number; month: number; dayOfMonth: number },
): string {
  return new Intl.DateTimeFormat(LOCALES[lang], {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(new Date(Date.UTC(date.year, date.month - 1, date.dayOfMonth)));
}

export function formatNumber(lang: Lang, value: number): string {
  return new Intl.NumberFormat(LOCALES[lang]).format(value);
}

/** Angka desimal, mis. `1,05` (id) / `1.05` (en). */
export function formatDecimal(lang: Lang, value: number, digits = 2): string {
  return new Intl.NumberFormat(LOCALES[lang], {
    minimumFractionDigits: 0,
    maximumFractionDigits: digits,
  }).format(value);
}

/** Persen dari pecahan, mis. 0,035 → `3,5%`. `signed` menambah tanda + untuk nilai positif. */
export function formatPercent(lang: Lang, fraction: number, digits = 1, signed = false): string {
  return new Intl.NumberFormat(LOCALES[lang], {
    style: 'percent',
    maximumFractionDigits: digits,
    signDisplay: signed ? 'exceptZero' : 'auto',
  }).format(fraction);
}

/** Label bulan dari indeks bulan game (0 = Jan tahun awal), mis. `Jan 2027`. */
export function formatMonth(lang: Lang, startYear: number, month: number): string {
  return new Intl.DateTimeFormat(LOCALES[lang], {
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(new Date(Date.UTC(startYear + Math.floor(month / 12), month % 12, 1)));
}
