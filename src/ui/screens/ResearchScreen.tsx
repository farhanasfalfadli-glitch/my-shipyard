import { RESEARCH, RESEARCH_BRANCHES, type ResearchData } from '../../data/research';
import { researchBlocker, researchById, researchSpeed, type GameState } from '../../engine';
import { formatDecimal, formatMoney, formatNumber, formatPercent } from '../../i18n';
import { useLang } from '../../i18n/langStore';
import { useGame } from '../../store/gameStore';
import { researchEffectList } from '../format';
import { Panel, ProgressBar } from '../components/Panel';

export function ResearchScreen() {
  const { lang, t } = useLang();
  const game = useGame((s) => s.game);
  if (!game) return null;
  const active = game.research.active;
  const activeData = active ? researchById(active.id) : undefined;
  const progressText =
    active && activeData
      ? t('research.progress', {
          percent: formatPercent(lang, 1 - active.daysLeft / activeData.days, 0),
          days: formatNumber(lang, Math.ceil(active.daysLeft / researchSpeed(game))),
        })
      : '';

  return (
    <main className="mx-auto flex w-full max-w-6xl flex-col gap-4 p-4">
      <h1 className="sr-only">{t('research.heading')}</h1>
      <Panel title={t('research.active')}>
        {active && activeData ? (
          <div className="flex flex-col gap-2 text-sm">
            <p className="font-semibold text-white">{t(`research.${activeData.id}`)}</p>
            <ProgressBar value={1 - active.daysLeft / activeData.days} label={progressText} />
            <p className="text-xs text-steel-300">{progressText}</p>
          </div>
        ) : (
          <p className="text-sm text-steel-300">{t('research.none')}</p>
        )}
        <p className="mt-3 text-xs text-steel-400">
          {t('research.speed', { value: formatDecimal(lang, researchSpeed(game)) })} ·{' '}
          {t('research.speedHint')} · {t('research.completed')}:{' '}
          {formatNumber(lang, game.research.done.length)}/{formatNumber(lang, RESEARCH.length)}
        </p>
      </Panel>

      <div className="grid gap-4 lg:grid-cols-3">
        {RESEARCH_BRANCHES.map((branch) => (
          <Panel key={branch} title={t(`research.branch.${branch}`)}>
            <ol className="flex flex-col gap-2">
              {RESEARCH.filter((r) => r.branch === branch).map((r) => (
                <ResearchNode key={r.id} game={game} data={r} />
              ))}
            </ol>
          </Panel>
        ))}
      </div>
    </main>
  );
}

function ResearchNode({ game, data }: { game: GameState; data: ResearchData }) {
  const { lang, t } = useLang();
  const dispatch = useGame((s) => s.dispatch);
  const done = game.research.done.includes(data.id);
  const running = game.research.active?.id === data.id;
  const blocker = researchBlocker(game, data.id);
  const border = done
    ? 'border-sea-500/60'
    : running
      ? 'border-safety-500'
      : blocker === null
        ? 'border-steel-500'
        : 'border-navy-700';

  return (
    <li
      className={`rounded-md border bg-navy-900 p-3 text-sm ${border}`}
      data-testid="research-node"
    >
      <div className="flex items-start justify-between gap-2">
        <h3 className="font-semibold text-white">{t(`research.${data.id}`)}</h3>
        {done && <span className="text-xs font-semibold text-sea-500">{t('research.done')}</span>}
        {running && (
          <span className="text-xs font-semibold text-safety-500">{t('research.inProgress')}</span>
        )}
      </div>
      <p className="mt-1 text-steel-300">{researchEffectList(t, lang, data.effect)}</p>
      <p className="mt-1 text-xs text-steel-400">
        {t('research.cost', {
          costUsd: formatMoney(lang, data.costUsd),
          days: formatNumber(lang, data.days),
        })}
      </p>
      {data.requires.length > 0 && (
        <p className="mt-1 text-xs text-steel-400">
          {t('research.requires', {
            list: data.requires.map((id) => t(`research.${id}`)).join(', '),
          })}
        </p>
      )}
      {!done && !running && (
        <div className="mt-2 flex items-center gap-2">
          <button
            type="button"
            disabled={blocker !== null}
            onClick={() => {
              dispatch({ type: 'startResearch', researchId: data.id });
            }}
            className="rounded bg-safety-500 px-3 py-1 text-xs font-semibold text-navy-950 hover:bg-safety-400 disabled:cursor-not-allowed disabled:bg-navy-700 disabled:text-steel-500"
          >
            {t('research.start')}
          </button>
          {blocker !== null && blocker !== 'done' && blocker !== 'unknown' && (
            <span className="text-xs text-steel-400">{t(`research.blocked.${blocker}`)}</span>
          )}
        </div>
      )}
    </li>
  );
}
