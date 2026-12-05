import { BANKRUPTCY_DAYS } from '../../data/finance';
import { SPEEDS } from '../../data/time';
import { MAX_SHIPYARD_LEVEL } from '../../data/progression';
import { cashStatus, dayToDate, xpForLevel } from '../../engine';
import { formatGameDate, formatMoney, formatNumber } from '../../i18n';
import { useLang } from '../../i18n/langStore';
import { useGame } from '../../store/gameStore';
import { useUi } from '../../store/uiStore';
import { useSyncExternalStore } from 'react';
import { audio } from '../audio';

const CASH_COLORS = { ok: 'text-white', caution: 'text-warn-400', danger: 'text-danger-400' };

export function TopBar() {
  const { lang, t } = useLang();
  const game = useGame((s) => s.game);
  const speed = useGame((s) => s.speed);
  const setSpeed = useGame((s) => s.setSpeed);
  const quitToTitle = useGame((s) => s.quitToTitle);
  const setDialog = useUi((s) => s.setDialog);
  if (!game) return null;

  return (
    <header className="flex flex-wrap items-center gap-x-6 gap-y-2 border-b border-navy-700 bg-navy-950 px-4 py-2">
      <span className="font-bold text-white">{game.company.name}</span>

      <LevelBadge level={game.progression.level} xp={game.progression.xp} />

      <div className="flex flex-col leading-tight">
        <span className="text-xs text-steel-400">{t('topbar.cash')}</span>
        <span
          data-testid="cash"
          className={`font-mono font-semibold ${CASH_COLORS[cashStatus(game)]}`}
        >
          {formatMoney(lang, game.company.cash)}
        </span>
        {game.negativeCashDays > 0 && (
          <span data-testid="negative-cash" className="text-xs font-semibold text-danger-400">
            {t('topbar.negativeCash', { days: game.negativeCashDays, limit: BANKRUPTCY_DAYS })}
          </span>
        )}
      </div>

      <div className="flex flex-col leading-tight">
        <span className="text-xs text-steel-400">{t('topbar.date')}</span>
        <span data-testid="date" className="font-mono text-white">
          {formatGameDate(lang, dayToDate(game.day))}
        </span>
      </div>

      <div role="group" aria-label={t('topbar.speed')} className="flex items-center gap-1">
        {SPEEDS.map((s, i) => (
          <button
            key={s}
            type="button"
            aria-pressed={speed === s}
            title={`${s === 0 ? t('topbar.pause') : `${String(s)}x`} (${String(i + 1)})`}
            onClick={() => {
              setSpeed(s);
            }}
            className={`min-w-10 rounded px-2 py-1 font-mono text-sm transition-colors ${
              speed === s
                ? 'bg-safety-500 font-bold text-navy-950'
                : 'bg-navy-800 text-steel-300 hover:bg-navy-700'
            }`}
          >
            {s === 0 ? '❚❚' : `${String(s)}x`}
          </button>
        ))}
        {speed === 0 && (
          <span className="ml-2 text-xs font-bold tracking-widest text-warn-400">
            {t('topbar.paused')}
          </span>
        )}
      </div>

      <div className="ml-auto flex items-center gap-2">
        <MuteButton />
        <button
          type="button"
          onClick={() => {
            setSpeed(0);
            setDialog('save');
          }}
          className="rounded border border-steel-500 px-3 py-1 text-sm text-steel-300 hover:border-steel-300"
        >
          {t('topbar.save')}
        </button>
        <button
          type="button"
          onClick={quitToTitle}
          className="rounded border border-steel-500 px-3 py-1 text-sm text-steel-300 hover:border-steel-300"
        >
          {t('topbar.menu')}
        </button>
      </div>
    </header>
  );
}

function LevelBadge({ level, xp }: { level: number; xp: number }) {
  const { lang, t } = useLang();
  const max = level >= MAX_SHIPYARD_LEVEL;
  const from = xpForLevel(level);
  const to = xpForLevel(level + 1);
  const fraction = max ? 1 : (xp - from) / (to - from);
  const title = max
    ? t('level.max')
    : t('level.xp', { xp: formatNumber(lang, xp), next: formatNumber(lang, to) });
  return (
    <div className="flex flex-col leading-tight" title={title} data-testid="level">
      <span className="text-xs text-steel-400">{t('level.heading')}</span>
      <span className="flex items-center gap-2">
        <span className="font-mono font-semibold text-safety-500">
          {t('level.label', { level })}
        </span>
        <span
          className="h-1.5 w-16 overflow-hidden rounded bg-navy-700"
          role="progressbar"
          aria-label={title}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={Math.round(fraction * 100)}
        >
          <span
            className="block h-full bg-safety-500"
            style={{ width: `${String(Math.round(fraction * 100))}%` }}
          />
        </span>
      </span>
    </div>
  );
}

function MuteButton() {
  const { t } = useLang();
  const muted = useSyncExternalStore(
    (cb) => audio.subscribe(cb),
    () => audio.muted,
  );
  const label = muted ? t('topbar.unmute') : t('topbar.mute');
  return (
    <button
      type="button"
      aria-pressed={muted}
      aria-label={label}
      title={label}
      onClick={() => {
        audio.setMuted(!muted);
      }}
      className="rounded border border-steel-500 px-2 py-1 text-sm text-steel-300 hover:border-steel-300"
      data-testid="mute"
    >
      {muted ? '🔇' : '🔊'}
    </button>
  );
}
