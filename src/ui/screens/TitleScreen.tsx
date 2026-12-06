import { useEffect, useMemo, useState, type ReactNode, type SyntheticEvent } from 'react';
import {
  COMPANY_NAME_MAX_LENGTH,
  DEFAULT_COMPANY_NAME,
  STARTING_CASH_USD,
  STARTING_LOCATION,
} from '../../data/economy';
import { LOCATIONS } from '../../data/locations';
import { dayToDate, type GameMode } from '../../engine';
import { LANGS, formatGameDate, formatMoney, type MessageKey } from '../../i18n';
import { useLang } from '../../i18n/langStore';
import { useGame } from '../../store/gameStore';
import { listSlots, readSlot, type SlotInfo } from '../../store/saves';
import { useUi } from '../../store/uiStore';
import { PixelLogo } from '../components/PixelLogo';
import { TitleBackdrop } from './TitleBackdrop';

const TIPS: readonly MessageKey[] = [
  'title.tip.bid',
  'title.tip.roads',
  'title.tip.steel',
  'title.tip.keys',
  'title.tip.deadline',
];
const TIP_SECONDS = 8;

interface TitleScreenProps {
  onStart: (companyName: string, mode: GameMode) => void;
}

type OkSlot = Extract<SlotInfo, { status: 'ok' }>;

/** Simpanan terbaru (slot manual atau autosave) untuk tombol "Lanjutkan". */
function latestSave(): OkSlot | null {
  const ok = listSlots().filter((s): s is OkSlot => s.status === 'ok');
  ok.sort((a, b) => b.meta.savedAt - a.meta.savedAt);
  return ok[0] ?? null;
}

export function TitleScreen({ onStart }: TitleScreenProps) {
  const { lang, setLang, t } = useLang();
  const [showForm, setShowForm] = useState(false);
  const [name, setName] = useState(DEFAULT_COMPANY_NAME);
  const [mode, setMode] = useState<GameMode>('career');
  const setDialog = useUi((s) => s.setDialog);
  const resetUi = useUi((s) => s.reset);
  const loadGame = useGame((s) => s.loadGame);
  const latest = useMemo(() => latestSave(), []);

  const submit = (e: SyntheticEvent<HTMLFormElement>) => {
    e.preventDefault();
    onStart(name, mode);
  };

  const continueGame = () => {
    if (!latest) return;
    const result = readSlot(latest.slot);
    if (!result.ok) {
      setDialog('load');
      return;
    }
    resetUi();
    loadGame(result.state);
  };

  return (
    <main className="relative h-full min-h-[600px] overflow-hidden bg-navy-950">
      <TitleBackdrop />
      {/* Gelap di kiri untuk menu, terang di kanan agar galangan terlihat. */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-gradient-to-r from-navy-950 from-20% via-navy-950/75 via-45% to-transparent to-75%"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 bottom-0 h-40 bg-gradient-to-t from-navy-950/90 to-transparent"
      />

      <div className="relative z-10 flex h-full w-full max-w-[30rem] flex-col px-8 py-10 sm:px-12">
        <header>
          <h1>
            <span className="sr-only">{t('app.title')}</span>
            <PixelLogo className="h-auto w-full max-w-[24rem] drop-shadow-[0_6px_0_rgba(0,0,0,0.35)]" />
          </h1>
          <p className="mt-3 flex items-center gap-3 text-xs font-bold tracking-[0.35em] text-safety-400 uppercase">
            <span className="h-[3px] w-8 bg-safety-500" aria-hidden="true" />
            Shipyard Tycoon
          </p>
          <p className="mt-4 max-w-sm text-lg leading-snug font-semibold text-white">
            {t('app.tagline')}
          </p>
          <p className="mt-1 text-sm text-steel-300">
            {t('title.startingCapital', {
              amount: formatMoney(lang, STARTING_CASH_USD),
              city: LOCATIONS[STARTING_LOCATION].name,
            })}
          </p>
        </header>

        <div className="mt-8 flex-1">
          {showForm ? (
            <form
              onSubmit={submit}
              className="flex flex-col gap-3 rounded-xl border-2 border-navy-950 bg-navy-900/95 p-5 shadow-[0_6px_0_#070e1a] ring-1 ring-white/10 ring-inset"
            >
              <h2 className="text-lg font-extrabold text-white">{t('newGame.heading')}</h2>
              <label htmlFor="company-name" className="text-sm font-semibold text-steel-300">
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
                className="rounded-lg border-2 border-navy-700 bg-navy-950 px-3 py-2.5 font-semibold text-white focus:border-safety-400"
              />
              <fieldset className="mt-1">
                <legend className="mb-2 text-sm font-semibold text-steel-300">
                  {t('newGame.mode')}
                </legend>
                <div className="grid grid-cols-2 gap-2">
                  {(['career', 'sandbox'] as const).map((m) => (
                    <label
                      key={m}
                      className={`flex cursor-pointer flex-col gap-1 rounded-lg border-2 p-3 text-sm transition-colors ${
                        mode === m
                          ? 'border-safety-500 bg-navy-950 shadow-[0_3px_0_#b34d00]'
                          : 'border-navy-700 hover:border-steel-500'
                      }`}
                    >
                      <span className="flex items-center gap-2 font-bold text-white">
                        <input
                          type="radio"
                          name="mode"
                          value={m}
                          checked={mode === m}
                          onChange={() => {
                            setMode(m);
                          }}
                          className="accent-safety-500"
                        />
                        {t(`mode.${m}`)}
                      </span>
                      <span className="text-xs leading-snug text-steel-400">
                        {t(`mode.${m}Desc`)}
                      </span>
                    </label>
                  ))}
                </div>
              </fieldset>
              <div className="mt-2 flex gap-3">
                <MenuButton
                  variant="secondary"
                  className="flex-1 justify-center"
                  onClick={() => {
                    setShowForm(false);
                  }}
                >
                  {t('newGame.back')}
                </MenuButton>
                <MenuButton type="submit" className="flex-1 justify-center">
                  {t('newGame.start')}
                </MenuButton>
              </div>
            </form>
          ) : (
            <nav className="flex flex-col gap-3" aria-label={t('app.title')}>
              {latest && (
                <MenuButton
                  icon={<IconPlay />}
                  onClick={continueGame}
                  detail={`${latest.meta.companyName} · ${formatGameDate(lang, dayToDate(latest.meta.day))}`}
                >
                  {t('title.continue')}
                </MenuButton>
              )}
              <MenuButton
                variant={latest ? 'secondary' : 'primary'}
                icon={<IconHull />}
                onClick={() => {
                  setShowForm(true);
                }}
              >
                {t('title.newGame')}
              </MenuButton>
              <MenuButton
                variant="secondary"
                icon={<IconFolder />}
                onClick={() => {
                  setDialog('load');
                }}
              >
                {t('title.loadGame')}
              </MenuButton>
            </nav>
          )}
        </div>

        <footer className="mt-8 flex items-center justify-between gap-4">
          <fieldset className="flex rounded-lg border-2 border-navy-950 bg-navy-900/90 p-1">
            <legend className="sr-only">{t('title.language')}</legend>
            {LANGS.map((code) => (
              <button
                key={code}
                type="button"
                aria-pressed={code === lang}
                onClick={() => {
                  setLang(code);
                }}
                className={`rounded-md px-3 py-1 text-sm font-semibold ${
                  code === lang ? 'bg-navy-700 text-white' : 'text-steel-400 hover:text-white'
                }`}
              >
                {t(code === 'id' ? 'lang.id' : 'lang.en')}
              </button>
            ))}
          </fieldset>
          <span className="text-xs text-steel-400">v1.0</span>
        </footer>
        <p className="mt-4 text-xs text-steel-400 lg:hidden">{t('title.smallScreen')}</p>
      </div>

      <TipCard />
    </main>
  );
}

/** Kartu tips bergilir di kanan bawah (pola layar muat game strategi). */
function TipCard() {
  const { t } = useLang();
  const [index, setIndex] = useState(0);
  useEffect(() => {
    const id = window.setInterval(() => {
      setIndex((i) => (i + 1) % TIPS.length);
    }, TIP_SECONDS * 1000);
    return () => {
      window.clearInterval(id);
    };
  }, []);
  const tip = TIPS[index] ?? 'title.tip.bid';
  return (
    <aside className="absolute right-8 bottom-8 z-10 hidden w-80 rounded-xl border-2 border-navy-950 bg-navy-900/90 p-4 shadow-[0_6px_0_#070e1a] ring-1 ring-white/10 ring-inset lg:block">
      <p className="text-xs font-bold tracking-[0.2em] text-safety-400 uppercase">
        {t('title.tipLabel')}
      </p>
      <p key={tip} className="mt-1 animate-[fade-in_0.5s_ease-out] text-sm leading-snug text-white">
        {t(tip)}
      </p>
      <div className="mt-3 flex gap-1" aria-hidden="true">
        {TIPS.map((key, i) => (
          <span
            key={key}
            className={`h-1 flex-1 rounded-full ${i === index ? 'bg-safety-500' : 'bg-navy-700'}`}
          />
        ))}
      </div>
    </aside>
  );
}

type Variant = 'primary' | 'secondary';

const MENU_VARIANTS: Record<Variant, string> = {
  primary:
    'bg-safety-500 text-navy-950 shadow-[0_5px_0_#a84800,0_10px_20px_rgba(0,0,0,0.35)] hover:bg-safety-400 active:shadow-[0_1px_0_#a84800]',
  secondary:
    'bg-navy-800/95 text-white ring-1 ring-white/10 ring-inset shadow-[0_5px_0_#070e1a,0_10px_20px_rgba(0,0,0,0.3)] hover:bg-navy-700 active:shadow-[0_1px_0_#070e1a]',
};

/** Tombol menu tebal ber-"bibir" yang turun saat ditekan (gaya tombol game kasual). */
function MenuButton({
  variant = 'primary',
  type = 'button',
  className = '',
  icon,
  detail,
  children,
  onClick,
}: {
  variant?: Variant;
  type?: 'button' | 'submit';
  className?: string;
  icon?: ReactNode;
  detail?: string;
  children: ReactNode;
  onClick?: () => void;
}) {
  return (
    <button
      type={type}
      onClick={onClick}
      className={`group flex items-center gap-3 rounded-xl border-2 border-navy-950 px-5 py-3 text-left transition-[transform,background-color,box-shadow] duration-75 active:translate-y-1 ${MENU_VARIANTS[variant]} ${className}`}
    >
      {icon && <span className="shrink-0 transition-transform group-hover:-rotate-6">{icon}</span>}
      <span className="flex min-w-0 flex-col">
        <span className="text-base font-extrabold tracking-wide uppercase">{children}</span>
        {detail && <span className="truncate text-xs font-semibold opacity-80">{detail}</span>}
      </span>
    </button>
  );
}

// Ikon pixel 12×12 buatan sendiri.
function PixelIcon({ rows }: { rows: readonly string[] }) {
  return (
    <svg viewBox="0 0 12 12" className="h-6 w-6" shapeRendering="crispEdges" aria-hidden="true">
      {rows.flatMap((row, y) =>
        Array.from({ length: row.length }, (_, x) => row.charAt(x)).map((c, x) =>
          c === '1' ? (
            <rect
              key={`${String(x)}-${String(y)}`}
              x={x}
              y={y}
              width={1}
              height={1}
              fill="currentColor"
            />
          ) : null,
        ),
      )}
    </svg>
  );
}

const IconPlay = () => (
  <PixelIcon
    rows={[
      '000000000000',
      '001100000000',
      '001111000000',
      '001111110000',
      '001111111100',
      '001111111111',
      '001111111111',
      '001111111100',
      '001111110000',
      '001111000000',
      '001100000000',
      '000000000000',
    ]}
  />
);

const IconHull = () => (
  <PixelIcon
    rows={[
      '000001000000',
      '000001000000',
      '000011100000',
      '000011100000',
      '000111110000',
      '000000000000',
      '111111111111',
      '111111111111',
      '011111111110',
      '001111111100',
      '000000000000',
      '010101010101',
    ]}
  />
);

const IconFolder = () => (
  <PixelIcon
    rows={[
      '000000000000',
      '111100000000',
      '100011111110',
      '100000000010',
      '111111111111',
      '100000000001',
      '100000000001',
      '100000000001',
      '100000000001',
      '111111111111',
      '000000000000',
      '000000000000',
    ]}
  />
);
