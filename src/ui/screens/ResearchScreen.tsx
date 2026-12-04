import { formatNumber } from '../../i18n';
import { useLang } from '../../i18n/langStore';
import { useGame } from '../../store/gameStore';
import { Panel } from '../components/Panel';

export function ResearchScreen() {
  const { lang, t } = useLang();
  const research = useGame((s) => s.game?.research);
  if (!research) return null;
  return (
    <main className="mx-auto flex w-full max-w-6xl flex-col gap-4 p-4">
      <Panel title={t('research.heading')}>
        <dl className="grid gap-2 text-sm sm:grid-cols-2">
          <div>
            <dt className="text-steel-400">{t('research.active')}</dt>
            <dd className="text-white">
              {research.active
                ? `${research.active.id} · ${t('research.daysLeft', { days: formatNumber(lang, research.active.daysLeft) })}`
                : t('research.none')}
            </dd>
          </div>
          <div>
            <dt className="text-steel-400">{t('research.completed')}</dt>
            <dd className="text-white">{formatNumber(lang, research.done.length)}</dd>
          </div>
        </dl>
        <p className="mt-4 text-sm text-steel-400">{t('research.locked')}</p>
      </Panel>
    </main>
  );
}
