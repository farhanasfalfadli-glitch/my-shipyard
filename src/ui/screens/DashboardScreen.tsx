import { ROLE_ORDER } from '../../data/roles';
import {
  cashRunwayDays,
  cashStatus,
  dailyCostOfFacility,
  dailyCosts,
  dailyWageOf,
  dayToDate,
  impressionScore,
  valuation,
  type FacilityKind,
} from '../../engine';
import { formatGameDate, formatMoney, formatNumber } from '../../i18n';
import { useLang } from '../../i18n/langStore';
import { useGame } from '../../store/gameStore';
import { AchievementsPanel, CareerPanel, MissionsPanel } from '../components/GoalPanels';
import { Panel, Stat } from '../components/Panel';
import { formatLogEntry, roleLabel } from '../format';

const STATUS_STYLES = {
  ok: 'border-navy-700',
  caution: 'border-warn-400',
  danger: 'border-danger-400',
};

export function DashboardScreen() {
  const { lang, t } = useLang();
  const game = useGame((s) => s.game);
  if (!game) return null;

  const costs = dailyCosts(game);
  const status = cashStatus(game);
  const runway = cashRunwayDays(game);
  const workforce = [...game.workforce].sort(
    (a, b) => ROLE_ORDER.indexOf(a.role) - ROLE_ORDER.indexOf(b.role),
  );
  const recentLog = game.log.slice(-8).reverse();

  return (
    <main className="mx-auto grid w-full max-w-6xl gap-4 p-4 lg:grid-cols-3">
      <h1 className="sr-only">{t('dash.heading')}</h1>

      <section className="grid gap-4 sm:grid-cols-3 lg:col-span-3">
        <Stat label={t('dash.dailyCost')} value={formatMoney(lang, costs.total)}>
          {t('dash.dailyCostDetail', {
            wagesUsd: formatMoney(lang, costs.wages),
            facilitiesUsd: formatMoney(lang, costs.facilities),
            interestUsd: formatMoney(lang, costs.interest),
          })}
        </Stat>
        <Stat
          label={t('dash.runway')}
          value={
            Number.isFinite(runway)
              ? t('dash.runwayDays', { days: formatNumber(lang, runway) })
              : '∞'
          }
          className={STATUS_STYLES[status]}
        >
          {status === 'danger' && <span className="text-danger-400">{t('dash.warnDanger')}</span>}
          {status === 'caution' && <span className="text-warn-400">{t('dash.warnCaution')}</span>}
        </Stat>
        <Stat
          label={t('dash.steel')}
          value={t('dash.perTon', { priceUsd: formatMoney(lang, game.market.steelPrice) })}
        />
      </section>

      <CareerPanel game={game} />
      <MissionsPanel game={game} />
      <Panel title={t('dash.impression')}>
        <p className="font-mono text-2xl font-bold text-white" data-testid="impression">
          {formatNumber(lang, impressionScore(game))} / 100
        </p>
        <p className="mt-3 text-sm text-steel-400">{t('dash.valuation')}</p>
        <p className="font-mono text-lg text-white">{formatMoney(lang, valuation(game))}</p>
      </Panel>

      <Panel title={t('dash.workforce')} className="lg:col-span-2">
        <table className="w-full text-sm">
          <thead className="text-left text-steel-400">
            <tr>
              <th className="py-1 font-medium">{t('dash.role')}</th>
              <th className="py-1 text-right font-medium">{t('dash.count')}</th>
              <th className="py-1 text-right font-medium">{t('dash.skill')}</th>
              <th className="py-1 text-right font-medium">{t('dash.morale')}</th>
              <th className="py-1 text-right font-medium">{t('dash.wage')}</th>
            </tr>
          </thead>
          <tbody>
            {workforce.map((g) => (
              <tr key={`${g.locationId}-${g.role}`} className="border-t border-navy-700">
                <td className="py-1.5 text-white">{roleLabel(t, g.role)}</td>
                <td className="py-1.5 text-right font-mono">{formatNumber(lang, g.count)}</td>
                <td className="py-1.5 text-right font-mono">{g.skill}</td>
                <td className="py-1.5 text-right font-mono">{g.morale}</td>
                <td className="py-1.5 text-right font-mono">{formatMoney(lang, dailyWageOf(g))}</td>
              </tr>
            ))}
            <tr className="border-t-2 border-navy-700 font-semibold text-white">
              <td className="py-1.5">{t('dash.total')}</td>
              <td className="py-1.5 text-right font-mono">
                {formatNumber(
                  lang,
                  workforce.reduce((n, g) => n + g.count, 0),
                )}
              </td>
              <td colSpan={2} />
              <td className="py-1.5 text-right font-mono">{formatMoney(lang, costs.wages)}</td>
            </tr>
          </tbody>
        </table>
      </Panel>

      <Panel title={t('dash.facilities')}>
        <ul className="flex flex-col gap-2 text-sm">
          {game.facilities.map((f) => (
            <li key={f.id} className="flex justify-between gap-2 border-t border-navy-700 pt-2">
              <span className="text-white">{t(`facility.${f.kind satisfies FacilityKind}`)}</span>
              <span className="font-mono text-steel-400">
                Lv {f.level} · {formatMoney(lang, dailyCostOfFacility(f))}
              </span>
            </li>
          ))}
        </ul>
        <dl className="mt-4 grid grid-cols-2 gap-2 text-sm">
          <dt className="text-steel-400">{t('dash.activeProjects')}</dt>
          <dd className="text-right font-mono text-white">
            {game.projects.filter((p) => p.status === 'active').length}
          </dd>
          <dt className="text-steel-400">{t('dash.openTenders')}</dt>
          <dd className="text-right font-mono text-white">{game.tenders.length}</dd>
        </dl>
      </Panel>

      <AchievementsPanel game={game} className="lg:col-span-3" />

      <Panel title={t('dash.log')} className="lg:col-span-3">
        <ul className="flex flex-col gap-1 text-sm" data-testid="log">
          {recentLog.map((e, i) => (
            <li key={`${String(e.day)}-${String(i)}`} className="flex gap-3">
              <span className="w-28 shrink-0 font-mono text-steel-400">
                {formatGameDate(lang, dayToDate(e.day))}
              </span>
              <span className={e.important ? 'font-semibold text-danger-400' : 'text-steel-300'}>
                {formatLogEntry(t, lang, e)}
              </span>
            </li>
          ))}
        </ul>
        <p className="mt-3 text-xs text-steel-400">{t('dash.shortcuts')}</p>
      </Panel>
    </main>
  );
}
