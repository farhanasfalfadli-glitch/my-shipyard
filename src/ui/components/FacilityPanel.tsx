import { useState } from 'react';
import { DEPARTMENT_ORDER, DEPARTMENTS } from '../../data/departments';
import { FACILITIES } from '../../data/facilities';
import { MAX_FACILITY_LEVEL } from '../../data/map';
import {
  dailyCostOfFacility,
  facilityEfficiency,
  isConnected,
  missingCoverage,
  moveBlocker,
  sellBlocker,
  sellRefund,
  upgradeBlocker,
  upgradeCost,
  upgradeDays,
  type Facility,
  type GameState,
} from '../../engine';
import { formatMoney, formatNumber } from '../../i18n';
import { useLang } from '../../i18n/langStore';
import { useGame } from '../../store/gameStore';
import { useUi } from '../../store/uiStore';
import { shipLabel } from '../format';
import { Button } from './Button';

/** Panel gedung saat diklik di peta (brief §3.1). */
export function FacilityPanel({ game, facility }: { game: GameState; facility: Facility }) {
  const { lang, t } = useLang();
  const dispatch = useGame((s) => s.dispatch);
  const { setTool, select } = useUi();
  const [confirmSell, setConfirmSell] = useState(false);
  const data = FACILITIES[facility.kind];
  const efficiency = facilityEfficiency(game, facility);
  const missing = missingCoverage(game, facility);
  const project = game.projects.find((p) => p.status === 'active' && p.berthId === facility.id);
  const upBlock = upgradeBlocker(game, facility);
  const sellBlock = sellBlocker(game, facility);
  const moveBlock = moveBlocker(game, facility);
  const departments = DEPARTMENT_ORDER.filter((id) =>
    DEPARTMENTS[id].buildings.includes(facility.kind),
  );

  let status: string;
  let statusClass = 'text-sea-500';
  if (facility.constructionDaysLeft > 0) {
    status = t('panel.constructing', { days: facility.constructionDaysLeft });
    statusClass = 'text-safety-400';
  } else if (facility.downDays > 0) {
    status = t('panel.down', { days: facility.downDays });
    statusClass = 'text-danger-400';
  } else if (!isConnected(game, facility)) {
    status = t('panel.disconnected');
    statusClass = 'text-danger-400';
  } else {
    status = t('panel.operating', { percent: formatNumber(lang, Math.round(efficiency * 100)) });
    if (efficiency < 1) statusClass = 'text-warn-400';
  }

  return (
    <aside
      aria-label={t(`facility.${facility.kind}`)}
      className="flex w-72 shrink-0 flex-col gap-3 overflow-y-auto border-l border-navy-700 bg-navy-950 p-4 text-sm"
    >
      <div className="flex items-start justify-between gap-2">
        <div>
          <h2 className="text-lg font-bold text-white">{t(`facility.${facility.kind}`)}</h2>
          <p className="text-steel-400">
            {t('panel.level', { level: facility.level, max: MAX_FACILITY_LEVEL })} ·{' '}
            {t(`yard.category.${data.category}`)}
          </p>
          {departments.length > 0 && (
            <p className="text-xs text-steel-400">
              {t('panel.departments', {
                list: departments.map((id) => t(`dept.${id}`)).join(', '),
              })}
            </p>
          )}
        </div>
        <button
          type="button"
          aria-label={t('panel.close')}
          onClick={() => {
            select(null);
          }}
          className="rounded px-2 text-lg text-steel-400 hover:text-white"
        >
          ×
        </button>
      </div>

      <p className={`font-semibold ${statusClass}`}>{status}</p>
      {missing.length > 0 && facility.constructionDaysLeft === 0 && (
        <p className="text-warn-400">
          {t('panel.missing', { list: missing.map((m) => t(`coverage.${m}`)).join(', ') })}
        </p>
      )}

      <dl className="grid grid-cols-2 gap-y-1">
        <dt className="text-steel-400">{t('dash.cost')}</dt>
        <dd className="text-right font-mono text-white">
          {formatMoney(lang, dailyCostOfFacility(facility))}
        </dd>
        {data.provides && (
          <>
            <dt className="text-steel-400">{t('panel.provides')}</dt>
            <dd className="text-right text-white">
              {t(`coverage.${data.provides.type}`)} · r{data.provides.radius}
            </dd>
          </>
        )}
        {data.productionBonus > 0 && (
          <>
            <dt className="text-steel-400">{t('panel.bonus')}</dt>
            <dd className="text-right font-mono text-white">
              +{Math.round(data.productionBonus * 100)}%
            </dd>
          </>
        )}
        {project && (
          <>
            <dt className="text-steel-400">{t('panel.ship')}</dt>
            <dd className="text-right text-white">{shipLabel(t, project.shipType)}</dd>
          </>
        )}
      </dl>

      <div className="flex flex-col gap-2 border-t border-navy-700 pt-3">
        <Button
          className="!px-3 !py-2 text-sm"
          disabled={upBlock !== null}
          onClick={() => {
            dispatch({ type: 'upgradeFacility', facilityId: facility.id });
          }}
        >
          {facility.level >= MAX_FACILITY_LEVEL
            ? t('panel.maxLevel')
            : t('panel.upgrade', {
                costUsd: formatMoney(lang, upgradeCost(facility)),
                days: upgradeDays(facility),
              })}
        </Button>
        {upBlock && upBlock !== 'maxLevel' && (
          <p className="text-xs text-steel-400">{t(`panel.blocked.${upBlock}`)}</p>
        )}
        <Button
          variant="secondary"
          className="!px-3 !py-2 text-sm"
          disabled={moveBlock !== null}
          onClick={() => {
            setTool({ mode: 'move', facilityId: facility.id, rotated: facility.rotated });
          }}
        >
          {t('panel.move')}
        </Button>
        <Button
          variant="secondary"
          className={`!px-3 !py-2 text-sm ${confirmSell ? '!border-danger-400 !text-danger-400' : ''}`}
          disabled={sellBlock !== null}
          onClick={() => {
            if (!confirmSell) {
              setConfirmSell(true);
              return;
            }
            dispatch({ type: 'sellFacility', facilityId: facility.id });
            select(null);
          }}
        >
          {confirmSell
            ? t('panel.sellConfirm', { refundUsd: formatMoney(lang, sellRefund(facility)) })
            : t('panel.sell', { refundUsd: formatMoney(lang, sellRefund(facility)) })}
        </Button>
        {sellBlock && <p className="text-xs text-steel-400">{t(`panel.blocked.${sellBlock}`)}</p>}
      </div>
    </aside>
  );
}
