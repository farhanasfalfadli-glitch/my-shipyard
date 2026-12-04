import { COMPETITORS } from '../../data/competitors';
import { LOCATIONS } from '../../data/locations';
import type { LocationId, Region } from '../../engine';
import { formatNumber } from '../../i18n';
import { useLang } from '../../i18n/langStore';
import { useGame } from '../../store/gameStore';
import { Panel, Stat } from '../components/Panel';

const REGIONS: readonly Region[] = ['asia', 'europe', 'americas'];

export function WorldScreen() {
  const { lang, t } = useLang();
  const game = useGame((s) => s.game);
  if (!game) return null;
  const percent = (v: number) => `${formatNumber(lang, Math.round(v * 100))}%`;
  const competitors = [...COMPETITORS].sort(
    (a, b) =>
      (game.competitors.find((c) => c.id === b.id)?.wins ?? 0) -
      (game.competitors.find((c) => c.id === a.id)?.wins ?? 0),
  );

  return (
    <main className="mx-auto flex w-full max-w-6xl flex-col gap-4 p-4">
      <h1 className="sr-only">{t('world.heading')}</h1>
      <section className="grid gap-4 sm:grid-cols-3" aria-label={t('world.reputation')}>
        {REGIONS.map((region) => (
          <Stat
            key={region}
            label={`${t('world.reputation')} · ${t(`region.${region}`)}`}
            value={formatNumber(lang, game.company.reputation[region])}
          />
        ))}
      </section>

      <Panel title={t('world.locations')}>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="text-left text-steel-400">
              <tr>
                <th className="py-1 font-medium">{t('world.location')}</th>
                <th className="py-1 font-medium">{t('world.region')}</th>
                <th className="py-1 text-right font-medium">{t('world.wage')}</th>
                <th className="py-1 text-right font-medium">{t('world.productivity')}</th>
                <th className="py-1 text-right font-medium">{t('world.tax')}</th>
                <th className="py-1 pl-4 font-medium" />
              </tr>
            </thead>
            <tbody>
              {(Object.keys(LOCATIONS) as LocationId[]).map((id) => {
                const loc = LOCATIONS[id];
                const owned = game.locations.includes(id);
                return (
                  <tr key={id} className="border-t border-navy-700">
                    <td className="py-1.5 text-white">
                      {loc.name} <span className="text-steel-400">({loc.country})</span>
                    </td>
                    <td className="py-1.5">{t(`region.${loc.region}`)}</td>
                    <td className="py-1.5 text-right font-mono">
                      ×{formatNumber(lang, loc.wageMultiplier)}
                    </td>
                    <td className="py-1.5 text-right font-mono">{percent(loc.productivity)}</td>
                    <td className="py-1.5 text-right font-mono">{percent(loc.taxRate)}</td>
                    <td className={`py-1.5 pl-4 ${owned ? 'text-sea-500' : 'text-steel-400'}`}>
                      {owned ? t('world.owned') : t('world.locked')}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </Panel>

      <Panel title={t('world.competitors')}>
        <table className="w-full text-sm">
          <thead className="text-left text-steel-400">
            <tr>
              <th className="py-1 font-medium">{t('world.competitor')}</th>
              <th className="py-1 font-medium">{t('world.country')}</th>
              {REGIONS.map((r) => (
                <th key={r} className="py-1 text-right font-medium">
                  {t(`region.${r}`)}
                </th>
              ))}
              <th className="py-1 text-right font-medium">{t('world.wins')}</th>
            </tr>
          </thead>
          <tbody>
            {competitors.map((c) => (
              <tr key={c.id} className="border-t border-navy-700">
                <td className="py-1.5 text-white">{c.name}</td>
                <td className="py-1.5">{c.country}</td>
                {REGIONS.map((r) => (
                  <td key={r} className="py-1.5 text-right font-mono">
                    {c.reputation[r]}
                  </td>
                ))}
                <td className="py-1.5 text-right font-mono text-white">
                  {formatNumber(lang, game.competitors.find((x) => x.id === c.id)?.wins ?? 0)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </Panel>
    </main>
  );
}
