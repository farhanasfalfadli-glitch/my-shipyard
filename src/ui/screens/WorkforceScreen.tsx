import { useState } from 'react';
import {
  HIRING_COST_PER_WORKER_USD,
  MAX_WORKERS_PER_ACTION,
  ROLE_ORDER,
  SEVERANCE_DAYS,
} from '../../data/roles';
import { dailyWageOf, type Role } from '../../engine';
import { formatMoney, formatNumber } from '../../i18n';
import { useLang } from '../../i18n/langStore';
import { useGame } from '../../store/gameStore';
import { Button } from '../components/Button';
import { Panel } from '../components/Panel';
import { roleLabel } from '../format';

export function WorkforceScreen() {
  const { lang, t } = useLang();
  const game = useGame((s) => s.game);
  const dispatch = useGame((s) => s.dispatch);
  const [amounts, setAmounts] = useState<Partial<Record<Role, number>>>({});
  if (!game) return null;

  return (
    <main className="mx-auto w-full max-w-6xl p-4">
      <Panel title={t('workforce.heading')}>
        <p className="mb-3 text-sm text-steel-400">
          {t('workforce.note', {
            hireUsd: formatMoney(lang, HIRING_COST_PER_WORKER_USD),
            days: SEVERANCE_DAYS,
          })}
        </p>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="text-left text-steel-400">
              <tr>
                <th className="py-1 font-medium">{t('dash.role')}</th>
                <th className="py-1 text-right font-medium">{t('dash.count')}</th>
                <th className="py-1 text-right font-medium">{t('dash.skill')}</th>
                <th className="py-1 text-right font-medium">{t('dash.morale')}</th>
                <th className="py-1 text-right font-medium">{t('dash.wage')}</th>
                <th className="py-1 pl-4 font-medium">{t('workforce.actions')}</th>
              </tr>
            </thead>
            <tbody>
              {ROLE_ORDER.map((role) => {
                const group = game.workforce.find(
                  (g) => g.role === role && g.locationId === game.locations[0],
                );
                const count = group?.count ?? 0;
                const amount = amounts[role] ?? 1;
                const hireCost = amount * HIRING_COST_PER_WORKER_USD;
                return (
                  <tr key={role} className="border-t border-navy-700" data-testid="workforce-row">
                    <td className="py-1.5 text-white">{roleLabel(t, role)}</td>
                    <td className="py-1.5 text-right font-mono">{formatNumber(lang, count)}</td>
                    <td className="py-1.5 text-right font-mono">{group?.skill ?? '–'}</td>
                    <td className="py-1.5 text-right font-mono">{group?.morale ?? '–'}</td>
                    <td className="py-1.5 text-right font-mono">
                      {group ? formatMoney(lang, dailyWageOf(group)) : '–'}
                    </td>
                    <td className="py-1.5 pl-4">
                      <div className="flex items-center gap-2">
                        <input
                          type="number"
                          min={1}
                          max={MAX_WORKERS_PER_ACTION}
                          value={amount}
                          aria-label={`${t('workforce.amount')} ${roleLabel(t, role)}`}
                          onChange={(e) => {
                            const n = Math.max(
                              1,
                              Math.min(
                                MAX_WORKERS_PER_ACTION,
                                Math.floor(Number(e.target.value) || 1),
                              ),
                            );
                            setAmounts((a) => ({ ...a, [role]: n }));
                          }}
                          className="w-16 rounded border border-navy-700 bg-navy-950 px-2 py-1 font-mono text-white"
                        />
                        <Button
                          className="!px-3 !py-1 text-sm"
                          disabled={hireCost > game.company.cash}
                          aria-label={`${t('workforce.hire')} ${roleLabel(t, role)}`}
                          title={t('workforce.hireCost', { costUsd: formatMoney(lang, hireCost) })}
                          onClick={() => {
                            dispatch({ type: 'hire', role, count: amount });
                          }}
                        >
                          {t('workforce.hire')}
                        </Button>
                        <Button
                          variant="secondary"
                          className="!px-3 !py-1 text-sm"
                          disabled={count < amount}
                          aria-label={`${t('workforce.fire')} ${roleLabel(t, role)}`}
                          onClick={() => {
                            dispatch({ type: 'fire', role, count: amount });
                          }}
                        >
                          {t('workforce.fire')}
                        </Button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </Panel>
    </main>
  );
}
