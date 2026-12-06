import { ACHIEVEMENTS, CAREER_GOALS, type GoalCondition } from '../../data/goals';
import {
  conditionProgress,
  currentCareerGoal,
  missionProgress,
  type GameState,
  type Mission,
} from '../../engine';
import { formatMoney, formatNumber, type Lang } from '../../i18n';
import { useLang } from '../../i18n/langStore';
import { Panel, ProgressBar } from './Panel';

/** Nilai syarat sebagai teks (uang diformat sebagai USD). */
function amountText(lang: Lang, c: GoalCondition, value: number): string {
  return c.type === 'cash' || c.type === 'valuation'
    ? formatMoney(lang, value)
    : formatNumber(lang, value);
}

export function CareerPanel({ game }: { game: GameState }) {
  const { lang, t } = useLang();
  if (game.mode === 'sandbox') {
    return (
      <Panel title={t('mode.sandbox')}>
        <p className="text-sm text-steel-300">{t('career.sandbox')}</p>
      </Panel>
    );
  }
  const goal = currentCareerGoal(game);
  const done = game.careerDone.length;
  return (
    <Panel title={t('career.heading')}>
      <p className="mb-2 text-xs text-steel-400" data-testid="career-progress">
        {t('career.progress', { done, total: CAREER_GOALS.length })}
      </p>
      {goal ? (
        <div className="flex flex-col gap-2 text-sm">
          <p className="text-steel-400">{t('career.next')}</p>
          <p className="font-semibold text-white">{t(`career.goal.${goal.id}`)}</p>
          <GoalProgress game={game} condition={goal.condition} />
          {(goal.rewardXp > 0 || goal.rewardUsd > 0) && (
            <p className="text-xs text-steel-400">
              {t('career.reward', {
                xp: formatNumber(lang, goal.rewardXp),
                rewardUsd: formatMoney(lang, goal.rewardUsd),
              })}
            </p>
          )}
        </div>
      ) : (
        <p className="text-sm text-sea-500">{t('career.allDone')}</p>
      )}
    </Panel>
  );
}

function GoalProgress({ game, condition }: { game: GameState; condition: GoalCondition }) {
  const { lang } = useLang();
  const p = conditionProgress(game, condition);
  const label = `${amountText(lang, condition, Math.min(p.value, p.target))} / ${amountText(lang, condition, p.target)}`;
  return (
    <div className="flex items-center gap-2">
      <ProgressBar value={p.target > 0 ? p.value / p.target : 1} label={label} />
      <span className="shrink-0 font-mono text-xs text-steel-300">{label}</span>
    </div>
  );
}

export function MissionsPanel({ game }: { game: GameState }) {
  const { t } = useLang();
  const missions = [...game.missions].sort((a, b) =>
    a.span === b.span ? 0 : a.span === 'short' ? -1 : 1,
  );
  return (
    <Panel title={t('mission.heading')}>
      <ul className="flex flex-col gap-3">
        {missions.map((m) => (
          <MissionItem key={m.id} game={game} mission={m} />
        ))}
      </ul>
    </Panel>
  );
}

function MissionItem({ game, mission }: { game: GameState; mission: Mission }) {
  const { lang, t } = useLang();
  const p = missionProgress(game, mission);
  const target =
    mission.kind === 'earnRevenue'
      ? formatMoney(lang, mission.target)
      : formatNumber(lang, mission.target);
  const valueText =
    mission.kind === 'earnRevenue'
      ? formatMoney(lang, Math.max(0, p.value))
      : formatNumber(lang, Math.max(0, p.value));
  const targetText =
    mission.kind === 'earnRevenue' ? formatMoney(lang, p.target) : formatNumber(lang, p.target);
  const label = `${valueText} / ${targetText}`;
  return (
    <li className="text-sm" data-testid="mission">
      <p className="text-xs text-steel-400">
        {t(mission.span === 'short' ? 'mission.short' : 'mission.long')} ·{' '}
        {t('mission.daysLeft', {
          days: formatNumber(lang, Math.max(0, mission.endDay - game.day)),
        })}
      </p>
      <p className="font-semibold text-white">{t(`mission.goal.${mission.kind}`, { target })}</p>
      <div className="mt-1 flex items-center gap-2">
        <ProgressBar value={p.target > 0 ? p.value / p.target : 0} label={label} />
        <span className="shrink-0 font-mono text-xs text-steel-300">{label}</span>
      </div>
      <p className="mt-0.5 text-xs text-steel-400">
        {t('mission.reward', {
          xp: formatNumber(lang, mission.rewardXp),
          rewardUsd: formatMoney(lang, mission.rewardUsd),
        })}
      </p>
    </li>
  );
}

export function AchievementsPanel({
  game,
  className = '',
}: {
  game: GameState;
  className?: string;
}) {
  const { lang, t } = useLang();
  return (
    <Panel
      title={t('achievement.heading')}
      className={className}
      actions={
        <span className="text-xs text-steel-400">
          {t('achievement.count', {
            count: formatNumber(lang, game.achievements.length),
            total: formatNumber(lang, ACHIEVEMENTS.length),
          })}
        </span>
      }
    >
      <ul className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
        {ACHIEVEMENTS.map((a) => {
          const got = game.achievements.includes(a.id);
          return (
            <li
              key={a.id}
              className={`rounded border p-2 text-sm ${got ? 'border-sea-500/60 bg-navy-900' : 'border-dashed border-navy-700'}`}
              data-testid="achievement"
            >
              <p className={`font-semibold ${got ? 'text-sea-500' : 'text-steel-300'}`}>
                {got ? '★ ' : '☆ '}
                {t(`achievement.${a.id}.title`)}
              </p>
              <p className="text-xs text-steel-400">{t(`achievement.${a.id}.desc`)}</p>
            </li>
          );
        })}
      </ul>
    </Panel>
  );
}
