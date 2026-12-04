import { BANKRUPTCY_DAYS } from '../../data/finance';
import { SPEEDS } from '../../data/time';
import { cashStatus, dayToDate } from '../../engine';
import { formatGameDate, formatMoney } from '../../i18n';
import { useLang } from '../../i18n/langStore';
import { useGame } from '../../store/gameStore';
import { useUi } from '../../store/uiStore';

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
