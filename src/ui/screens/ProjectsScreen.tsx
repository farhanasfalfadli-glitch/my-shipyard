import { OWNERS } from '../../data/owners';
import { SHIPS } from '../../data/ships';
import { dayToDate, projectProgress, stagesOf, type GameState, type Project } from '../../engine';
import { formatGameDate, formatMoney, formatNumber } from '../../i18n';
import { useLang } from '../../i18n/langStore';
import { useGame } from '../../store/gameStore';
import { BerthGantt } from '../components/BerthGantt';
import { Button } from '../components/Button';
import { Panel, ProgressBar } from '../components/Panel';
import { repairLabel, shipLabel, stageLabel } from '../format';
import { Term } from '../components/Term';

export function ProjectsScreen() {
  const { t } = useLang();
  const game = useGame((s) => s.game);
  if (!game) return null;
  const active = game.projects.filter((p) => p.status === 'active');
  const history = game.projects.filter((p) => p.status === 'delivered').reverse();
  return (
    <main className="mx-auto flex w-full max-w-6xl flex-col gap-4 p-4">
      <Panel title={t('gantt.heading')}>
        <BerthGantt game={game} />
      </Panel>
      <Panel title={`${t('project.heading')} · ${t('project.active')}`}>
        {active.length === 0 ? (
          <p className="text-sm text-steel-400">{t('project.empty')}</p>
        ) : (
          <ul className="flex flex-col gap-3">
            {active.map((p) => (
              <ProjectCard key={p.id} game={game} project={p} />
            ))}
          </ul>
        )}
      </Panel>
      {history.length > 0 && (
        <Panel title={t('project.history')}>
          <ul className="flex flex-col gap-3">
            {history.map((p) => (
              <ProjectCard key={p.id} game={game} project={p} />
            ))}
          </ul>
        </Panel>
      )}
    </main>
  );
}

function ProjectCard({ game, project }: { game: GameState; project: Project }) {
  const { lang, t } = useLang();
  const dispatch = useGame((s) => s.dispatch);
  const owner = OWNERS.find((o) => o.id === project.ownerId);
  const berth = game.facilities.find((f) => f.id === project.berthId);
  const progress = projectProgress(project);
  const delivered = project.status === 'delivered';
  const daysLeft = project.deadlineDay - game.day;
  const variation = project.variation;

  return (
    <li className="rounded-md border border-navy-700 bg-navy-900 p-3" data-testid="project">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="font-semibold text-white">
            {shipLabel(t, project.shipType)}{' '}
            <span className="font-normal text-steel-400">
              · {SHIPS[project.shipType].sizeLabel} · {t(`kind.${project.kind}`)}
            </span>
          </p>
          {project.repairType && (
            <p className="text-sm text-steel-300">
              <Term
                label={repairLabel(t, project.repairType)}
                hint={t(`glossary.repair.${project.repairType}`)}
              />
            </p>
          )}
          <p className="text-sm text-steel-400">{owner?.name}</p>
        </div>
        <dl className="grid grid-cols-3 gap-x-5 text-sm">
          <dt className="text-steel-400">{t('project.value')}</dt>
          <dt className="text-steel-400">{t('project.paid')}</dt>
          <dt className="text-steel-400">{t('project.deadline')}</dt>
          <dd className="font-mono text-white">{formatMoney(lang, project.contractValueUsd)}</dd>
          <dd className="font-mono text-white">{formatMoney(lang, project.paidUsd)}</dd>
          <dd className="font-mono text-white">
            {formatGameDate(lang, dayToDate(project.deadlineDay))}
          </dd>
        </dl>
      </div>

      <ol className="mt-3 flex flex-wrap gap-1 text-xs">
        {stagesOf(project).map((stage, i) => (
          <li
            key={stage.id}
            className={`rounded px-2 py-0.5 ${
              i < project.stageIndex || delivered
                ? 'bg-sea-500 text-navy-950'
                : i === project.stageIndex
                  ? 'bg-safety-500 font-semibold text-navy-950'
                  : 'bg-navy-800 text-steel-400'
            }`}
          >
            <Term label={stageLabel(t, stage.id)} hint={t(`glossary.stage.${stage.id}`)} />
          </li>
        ))}
      </ol>

      <div className="mt-2 flex items-center gap-3">
        <ProgressBar value={progress} label={t('project.progress')} />
        <span className="w-12 text-right font-mono text-sm text-white">
          {formatNumber(lang, Math.floor(progress * 100))}%
        </span>
      </div>

      <div className="mt-2 flex flex-wrap gap-x-5 gap-y-1 text-sm">
        {delivered ? (
          <span className="text-sea-500">
            {t('project.delivered', {
              date: formatGameDate(lang, dayToDate(project.deliveredDay ?? 0)),
            })}{' '}
            (
            {(project.deliveredDay ?? 0) <= project.deadlineDay
              ? t('project.onTime')
              : t('project.late')}
            )
          </span>
        ) : (
          <>
            <span
              className={
                daysLeft < 0
                  ? 'text-danger-400'
                  : daysLeft < 14
                    ? 'text-warn-400'
                    : 'text-steel-300'
              }
            >
              {daysLeft < 0
                ? t('project.daysLate', { days: -daysLeft })
                : t('project.daysLeft', { days: daysLeft })}
            </span>
            <span className="text-steel-400">
              {t('project.berth')}: {berth ? t(`facility.${berth.kind}`) : t('project.noBerth')}
            </span>
            {project.blocked && (
              <span className="font-semibold text-danger-400">
                {t(`project.blocked.${project.blocked}`)}
              </span>
            )}
          </>
        )}
        {project.penaltyPaidUsd > 0 && (
          <span className="text-danger-400">
            {t('project.penaltyPaid', { amountUsd: formatMoney(lang, project.penaltyPaidUsd) })}
          </span>
        )}
      </div>

      {variation?.status === 'offered' && !delivered && (
        <div className="mt-3 flex flex-wrap items-center gap-3 rounded border border-warn-400 p-2 text-sm">
          <span className="text-warn-400">
            {t('project.variation', {
              hours: formatNumber(lang, variation.extraHours),
              priceUsd: formatMoney(lang, variation.priceUsd),
            })}
          </span>
          <div className="ml-auto flex gap-2">
            <Button
              className="!px-3 !py-1 text-sm"
              onClick={() => {
                dispatch({ type: 'answerVariation', projectId: project.id, accept: true });
              }}
            >
              {t('project.accept')}
            </Button>
            <Button
              variant="secondary"
              className="!px-3 !py-1 text-sm"
              onClick={() => {
                dispatch({ type: 'answerVariation', projectId: project.id, accept: false });
              }}
            >
              {t('project.decline')}
            </Button>
          </div>
        </div>
      )}
    </li>
  );
}
