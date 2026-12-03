import { STARTING_CASH_USD, STARTING_CITY } from '../../data/economy';
import { LANGS, formatMoney, type Lang, type MessageKey } from '../../i18n';
import { Button } from '../components/Button';

interface TitleScreenProps {
  lang: Lang;
  onLangChange: (lang: Lang) => void;
  t: (key: MessageKey, params?: Readonly<Record<string, string | number>>) => string;
}

export function TitleScreen({ lang, onLangChange, t }: TitleScreenProps) {
  return (
    <main className="relative flex min-h-full flex-col items-center justify-center overflow-hidden px-6 py-12">
      <ShipyardSkyline />
      <div className="relative z-10 flex w-full max-w-md flex-col items-center text-center">
        <p className="mb-3 text-sm font-semibold tracking-[0.3em] text-safety-400 uppercase">
          Shipyard Tycoon
        </p>
        <h1 className="text-5xl font-extrabold tracking-tight text-white sm:text-6xl">
          {t('app.title')}
        </h1>
        <p className="mt-4 text-lg text-steel-300">{t('app.tagline')}</p>
        <p className="mt-2 text-sm text-steel-400">
          {t('title.startingCapital', {
            amount: formatMoney(lang, STARTING_CASH_USD),
            city: STARTING_CITY,
          })}
        </p>

        <nav className="mt-10 flex w-full flex-col gap-3" aria-label={t('app.title')}>
          <Button disabled title={t('title.comingSoon')}>
            {t('title.newGame')}
          </Button>
          <Button variant="secondary" disabled title={t('title.comingSoon')}>
            {t('title.loadGame')}
          </Button>
        </nav>

        <fieldset className="mt-8 flex items-center gap-2">
          <legend className="sr-only">{t('title.language')}</legend>
          {LANGS.map((code) => (
            <button
              key={code}
              type="button"
              aria-pressed={code === lang}
              onClick={() => {
                onLangChange(code);
              }}
              className={`rounded px-3 py-1.5 text-sm transition-colors ${
                code === lang
                  ? 'bg-navy-700 font-semibold text-white'
                  : 'text-steel-400 hover:text-white'
              }`}
            >
              {t(code === 'id' ? 'lang.id' : 'lang.en')}
            </button>
          ))}
        </fieldset>

        <p className="mt-8 text-xs text-steel-400 lg:hidden">{t('title.smallScreen')}</p>
      </div>
    </main>
  );
}

/** Siluet galangan dekoratif (SVG buatan sendiri). */
function ShipyardSkyline() {
  return (
    <svg
      aria-hidden="true"
      className="pointer-events-none absolute inset-x-0 bottom-0 h-1/2 w-full"
      viewBox="0 0 1200 400"
      preserveAspectRatio="xMidYMax slice"
    >
      <defs>
        <linearGradient id="sea" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#1c3254" />
          <stop offset="1" stopColor="#070e1a" />
        </linearGradient>
      </defs>
      <g fill="#13233d">
        <rect x="140" y="120" width="14" height="200" />
        <rect x="100" y="120" width="260" height="12" />
        <rect x="330" y="132" width="4" height="80" />
        <rect x="860" y="80" width="16" height="240" />
        <rect x="760" y="80" width="300" height="14" />
        <rect x="800" y="94" width="4" height="110" />
        <rect x="420" y="240" width="160" height="80" />
        <rect x="600" y="210" width="120" height="110" />
      </g>
      <path d="M380 300h420l-40 40H430z" fill="#ff7a1a" opacity="0.85" />
      <rect x="470" y="260" width="90" height="40" fill="#a3b4c9" opacity="0.6" />
      <rect x="0" y="320" width="1200" height="80" fill="url(#sea)" />
    </svg>
  );
}
