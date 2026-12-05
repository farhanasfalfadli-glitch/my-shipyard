import { useState, type SyntheticEvent } from 'react';
import {
  COMPANY_NAME_MAX_LENGTH,
  DEFAULT_COMPANY_NAME,
  STARTING_CASH_USD,
  STARTING_LOCATION,
} from '../../data/economy';
import { LOCATIONS } from '../../data/locations';
import type { GameMode } from '../../engine';
import { LANGS, formatMoney } from '../../i18n';
import { useLang } from '../../i18n/langStore';
import { useUi } from '../../store/uiStore';
import { Button } from '../components/Button';

interface TitleScreenProps {
  onStart: (companyName: string, mode: GameMode) => void;
}

export function TitleScreen({ onStart }: TitleScreenProps) {
  const { lang, setLang, t } = useLang();
  const [showForm, setShowForm] = useState(false);
  const [name, setName] = useState(DEFAULT_COMPANY_NAME);
  const [mode, setMode] = useState<GameMode>('career');
  const setDialog = useUi((s) => s.setDialog);

  const submit = (e: SyntheticEvent<HTMLFormElement>) => {
    e.preventDefault();
    onStart(name, mode);
  };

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
            city: LOCATIONS[STARTING_LOCATION].name,
          })}
        </p>

        {showForm ? (
          <form
            onSubmit={submit}
            className="mt-10 flex w-full flex-col gap-3 rounded-lg border border-navy-700 bg-navy-900/90 p-5 text-left"
          >
            <h2 className="text-lg font-bold text-white">{t('newGame.heading')}</h2>
            <label htmlFor="company-name" className="text-sm text-steel-300">
              {t('newGame.companyName')}
            </label>
            <input
              id="company-name"
              value={name}
              maxLength={COMPANY_NAME_MAX_LENGTH}
              onChange={(e) => {
                setName(e.target.value);
              }}
              autoFocus
              className="rounded-md border border-steel-500 bg-navy-950 px-3 py-2 text-white focus:border-safety-400"
            />
            <fieldset className="mt-1 flex flex-col gap-2">
              <legend className="mb-1 text-sm text-steel-300">{t('newGame.mode')}</legend>
              {(['career', 'sandbox'] as const).map((m) => (
                <label
                  key={m}
                  className={`flex cursor-pointer gap-2 rounded-md border p-2 text-sm ${mode === m ? 'border-safety-500 bg-navy-950' : 'border-navy-700'}`}
                >
                  <input
                    type="radio"
                    name="mode"
                    value={m}
                    checked={mode === m}
                    onChange={() => {
                      setMode(m);
                    }}
                    className="mt-1 accent-safety-500"
                  />
                  <span>
                    <span className="block font-semibold text-white">{t(`mode.${m}`)}</span>
                    <span className="block text-xs text-steel-400">{t(`mode.${m}Desc`)}</span>
                  </span>
                </label>
              ))}
            </fieldset>
            <div className="mt-2 flex gap-3">
              <Button
                variant="secondary"
                className="flex-1"
                onClick={() => {
                  setShowForm(false);
                }}
              >
                {t('newGame.back')}
              </Button>
              <Button type="submit" className="flex-1">
                {t('newGame.start')}
              </Button>
            </div>
          </form>
        ) : (
          <nav className="mt-10 flex w-full flex-col gap-3" aria-label={t('app.title')}>
            <Button
              onClick={() => {
                setShowForm(true);
              }}
            >
              {t('title.newGame')}
            </Button>
            <Button
              variant="secondary"
              onClick={() => {
                setDialog('load');
              }}
            >
              {t('title.loadGame')}
            </Button>
          </nav>
        )}

        <fieldset className="mt-8 flex items-center gap-2">
          <legend className="sr-only">{t('title.language')}</legend>
          {LANGS.map((code) => (
            <button
              key={code}
              type="button"
              aria-pressed={code === lang}
              onClick={() => {
                setLang(code);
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
