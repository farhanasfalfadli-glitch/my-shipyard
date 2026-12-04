import { useState } from 'react';
import { DEPARTMENT_ORDER, DEPARTMENTS, FOCUS_EFFECTS } from '../../data/departments';
import { TRAITS } from '../../data/heads';
import {
  OVERTIME_ACCIDENT,
  OVERTIME_MORALE_PENALTY,
  OVERTIME_PRODUCTION,
  OVERTIME_WAGE,
} from '../../data/workforce';
import {
  departmentLevel,
  departmentValue,
  headquartersLevel,
  logisticsFactor,
  type DepartmentId,
  type Focus,
} from '../../engine';
import { formatDecimal, formatMoney } from '../../i18n';
import { useLang } from '../../i18n/langStore';
import { useGame } from '../../store/gameStore';
import { Button } from '../components/Button';
import { Panel } from '../components/Panel';
import { departmentValueText, modifierList } from '../format';

const FOCUSES: readonly Focus[] = ['balanced', 'cost', 'quality', 'speed'];
const MAX_LEVEL = 5;

export function DepartmentsScreen() {
  const { lang, t } = useLang();
  const game = useGame((s) => s.game);
  const dispatch = useGame((s) => s.dispatch);
  const [targets, setTargets] = useState<Record<string, DepartmentId>>({});
  if (!game) return null;

  const levels = new Map(DEPARTMENT_ORDER.map((id) => [id, departmentLevel(game, id)]));
  const staffed = DEPARTMENT_ORDER.filter((id) => (levels.get(id) ?? 0) > 0);

  return (
    <main className="mx-auto grid w-full max-w-6xl gap-4 p-4 lg:grid-cols-3">
      <Panel title={t('dept.heading')} className="lg:col-span-2">
        <p className="mb-1 text-sm text-steel-400">
          {t('dept.note', { level: headquartersLevel(game) })}
        </p>
        <p className="mb-3 text-sm text-steel-400">
          {t('dept.logistics', { value: formatDecimal(lang, logisticsFactor(game)) })}
        </p>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="text-left text-steel-400">
              <tr>
                <th className="py-1 font-medium">{t('dept.department')}</th>
                <th className="py-1 text-right font-medium">{t('dept.level')}</th>
                <th className="py-1 pl-4 font-medium">{t('dept.effect')}</th>
                <th className="py-1 pl-4 font-medium">{t('dept.head')}</th>
              </tr>
            </thead>
            <tbody>
              {DEPARTMENT_ORDER.map((id) => {
                const data = DEPARTMENTS[id];
                const level = levels.get(id) ?? 0;
                const head = game.heads[id];
                const next = level < MAX_LEVEL ? data.values[level + 1] : undefined;
                return (
                  <tr key={id} className="border-t border-navy-700" data-testid="dept-row">
                    <td className="py-1.5">
                      <span className="block text-white">{t(`dept.${id}`)}</span>
                      <span className="block text-xs text-steel-400">
                        {data.buildings.map((b) => t(`facility.${b}`)).join(', ')}
                      </span>
                    </td>
                    <td className="py-1.5 text-right font-mono">
                      {level === 0 ? (
                        <span className="text-warn-400" title={t('dept.noBuilding')}>
                          0
                        </span>
                      ) : (
                        level
                      )}
                    </td>
                    <td className="py-1.5 pl-4">
                      <span className="block">
                        {t(`dept.effect.${data.effect}`, {
                          value: departmentValueText(
                            t,
                            lang,
                            data.effect,
                            departmentValue(game, id),
                          ),
                        })}
                      </span>
                      {next !== undefined && (
                        <span className="block text-xs text-steel-400">
                          {t('dept.next', {
                            value: departmentValueText(t, lang, data.effect, next),
                          })}
                        </span>
                      )}
                    </td>
                    <td className="py-1.5 pl-4">
                      {head ? (
                        <div className="flex items-center gap-2">
                          <span>
                            <span className="block text-white">{head.name}</span>
                            <span className="block text-xs text-steel-400">
                              {t(`trait.${head.trait}`)} ·{' '}
                              {t('dept.salary', { salaryUsd: formatMoney(lang, head.salaryUsd) })}
                            </span>
                          </span>
                          <button
                            type="button"
                            aria-label={t('dept.fireLabel', { name: head.name })}
                            title={t('dept.fire')}
                            onClick={() => {
                              dispatch({ type: 'fireHead', departmentId: id });
                            }}
                            className="ml-auto rounded px-2 text-steel-400 hover:text-danger-400"
                          >
                            ✕
                          </button>
                        </div>
                      ) : (
                        <span className="text-steel-500">—</span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </Panel>

      <div className="flex flex-col gap-4">
        <Panel title={t('policy.heading')}>
          <p className="mb-3 text-xs text-steel-400">
            {t('policy.strength', {
              value: formatDecimal(lang, departmentValue(game, 'ceo')),
            })}
          </p>
          <fieldset>
            <legend className="mb-2 text-sm font-semibold text-white">{t('policy.focus')}</legend>
            <div className="flex flex-col gap-2">
              {FOCUSES.map((focus) => (
                <label
                  key={focus}
                  className={`cursor-pointer rounded border p-2 text-sm ${
                    game.policy.focus === focus
                      ? 'border-safety-500 bg-navy-900'
                      : 'border-navy-700 hover:border-steel-500'
                  }`}
                >
                  <input
                    type="radio"
                    name="focus"
                    value={focus}
                    checked={game.policy.focus === focus}
                    onChange={() => {
                      dispatch({ type: 'setPolicy', focus });
                    }}
                    className="mr-2 accent-safety-500"
                  />
                  <span className="font-semibold text-white">{t(`policy.focus.${focus}`)}</span>
                  <span className="mt-0.5 block text-xs text-steel-400">
                    {modifierList(t, lang, FOCUS_EFFECTS[focus])}
                  </span>
                </label>
              ))}
            </div>
          </fieldset>
          <OvertimeToggle />
        </Panel>

        <Panel title={t('dept.candidates')}>
          <p className="mb-3 text-xs text-steel-400">{t('dept.candidatesNote')}</p>
          {game.headCandidates.length === 0 ? (
            <p className="text-sm text-steel-400">{t('dept.noCandidates')}</p>
          ) : (
            <ul className="flex flex-col gap-3">
              {game.headCandidates.map((c) => {
                const target = targets[c.id] ?? staffed[0];
                return (
                  <li
                    key={c.id}
                    data-testid="head-candidate"
                    className="rounded border border-navy-700 bg-navy-900 p-3 text-sm"
                  >
                    <p className="font-semibold text-white">{c.name}</p>
                    <p className="text-xs text-steel-400">
                      {t(`trait.${c.trait}`)} · {modifierList(t, lang, TRAITS[c.trait])}
                    </p>
                    <p className="text-xs text-steel-400">
                      {t('dept.salary', { salaryUsd: formatMoney(lang, c.salaryUsd) })}
                    </p>
                    <div className="mt-2 flex gap-2">
                      <select
                        aria-label={t('dept.chooseDept', { name: c.name })}
                        value={target ?? ''}
                        disabled={staffed.length === 0}
                        onChange={(e) => {
                          const id = staffed.find((d) => d === e.target.value);
                          if (id) setTargets((prev) => ({ ...prev, [c.id]: id }));
                        }}
                        className="min-w-0 flex-1 rounded border border-navy-700 bg-navy-950 px-2 py-1 text-white"
                      >
                        {staffed.map((id) => (
                          <option key={id} value={id}>
                            {t(`dept.${id}`)}
                            {game.heads[id] ? ' ●' : ''}
                          </option>
                        ))}
                      </select>
                      <Button
                        className="!px-3 !py-1 text-sm"
                        disabled={target === undefined}
                        aria-label={t('dept.hireLabel', { name: c.name })}
                        onClick={() => {
                          if (target)
                            dispatch({ type: 'hireHead', candidateId: c.id, departmentId: target });
                        }}
                      >
                        {t('dept.hire')}
                      </Button>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </Panel>
      </div>
    </main>
  );
}

/** Saklar lembur (dipakai juga di layar Tenaga Kerja). */
export function OvertimeToggle() {
  const { lang, t } = useLang();
  const overtime = useGame((s) => s.game?.policy.overtime ?? false);
  const dispatch = useGame((s) => s.dispatch);
  return (
    <label className="mt-4 flex cursor-pointer items-start gap-2 text-sm">
      <input
        type="checkbox"
        checked={overtime}
        onChange={(e) => {
          dispatch({ type: 'setPolicy', overtime: e.target.checked });
        }}
        className="mt-1 accent-safety-500"
      />
      <span>
        <span className="font-semibold text-white">{t('policy.overtime')}</span>
        <span className="block text-xs text-steel-400">
          {t('policy.overtimeDesc', {
            production: formatDecimal(lang, OVERTIME_PRODUCTION),
            wage: formatDecimal(lang, OVERTIME_WAGE),
            accident: formatDecimal(lang, OVERTIME_ACCIDENT),
            morale: OVERTIME_MORALE_PENALTY,
          })}
        </span>
      </span>
    </label>
  );
}
