import { useState } from 'react';
import { MATERIAL_LEAD_DAYS } from '../../data/market';
import {
  dayToDate,
  materialShortfall,
  materialUnitPrice,
  orderCost,
  type Material,
} from '../../engine';
import { formatGameDate, formatMoney, formatNumber } from '../../i18n';
import { useLang } from '../../i18n/langStore';
import { useGame } from '../../store/gameStore';
import { Button } from '../components/Button';
import { Panel } from '../components/Panel';
import { materialLabel, unitLabel } from '../format';

const MATERIALS: readonly Material[] = ['steel', 'machinery', 'electronics', 'paint'];

export function WarehouseScreen() {
  const { lang, t } = useLang();
  const game = useGame((s) => s.game);
  const dispatch = useGame((s) => s.dispatch);
  const [quantities, setQuantities] = useState<Record<Material, number>>({
    steel: 100,
    machinery: 5,
    electronics: 5,
    paint: 10,
  });
  if (!game) return null;

  const shortfall = materialShortfall(game);
  const shortfallCost = MATERIALS.reduce((sum, m) => sum + orderCost(game, m, shortfall[m]), 0);
  const incoming = (m: Material) =>
    game.materialOrders.filter((o) => o.material === m).reduce((n, o) => n + o.quantity, 0);
  const orderAll = () => {
    for (const m of MATERIALS) {
      if (shortfall[m] > 0)
        dispatch({ type: 'orderMaterial', material: m, quantity: shortfall[m] });
    }
  };

  return (
    <main className="mx-auto flex w-full max-w-6xl flex-col gap-4 p-4">
      <Panel
        title={t('warehouse.heading')}
        actions={
          shortfallCost > 0 ? (
            <Button
              className="!px-3 !py-1.5 text-sm"
              disabled={shortfallCost > game.company.cash}
              title={shortfallCost > game.company.cash ? t('warehouse.notEnoughCash') : undefined}
              onClick={orderAll}
            >
              {t('warehouse.orderAll', { costUsd: formatMoney(lang, shortfallCost) })}
            </Button>
          ) : (
            <span className="text-sm text-sea-500">{t('warehouse.noShortfall')}</span>
          )
        }
      >
        <table className="w-full text-sm">
          <thead className="text-left text-steel-400">
            <tr>
              <th className="py-1 font-medium">{t('warehouse.material')}</th>
              <th className="py-1 text-right font-medium">{t('warehouse.stock')}</th>
              <th className="py-1 text-right font-medium">{t('warehouse.incoming')}</th>
              <th className="py-1 text-right font-medium">{t('warehouse.shortfall')}</th>
              <th className="py-1 text-right font-medium">{t('warehouse.price')}</th>
              <th className="py-1 text-right font-medium">{t('warehouse.leadTime')}</th>
              <th className="py-1 text-right font-medium">{t('warehouse.order')}</th>
            </tr>
          </thead>
          <tbody>
            {MATERIALS.map((m) => {
              const qty = quantities[m];
              const cost = orderCost(game, m, qty);
              return (
                <tr key={m} className="border-t border-navy-700">
                  <td className="py-2 text-white">{materialLabel(t, m)}</td>
                  <td className="py-2 text-right font-mono">
                    {formatNumber(lang, Math.floor(game.inventory[m]))} {unitLabel(t, m)}
                  </td>
                  <td className="py-2 text-right font-mono">{formatNumber(lang, incoming(m))}</td>
                  <td
                    className={`py-2 text-right font-mono ${shortfall[m] > 0 ? 'text-danger-400' : ''}`}
                  >
                    {formatNumber(lang, shortfall[m])}
                  </td>
                  <td className="py-2 text-right font-mono">
                    {formatMoney(lang, materialUnitPrice(game, m))}/{unitLabel(t, m)}
                  </td>
                  <td className="py-2 text-right font-mono">
                    {t('tender.days', { days: MATERIAL_LEAD_DAYS[m] })}
                  </td>
                  <td className="py-2">
                    <div className="flex items-center justify-end gap-2">
                      <input
                        type="number"
                        min={1}
                        aria-label={t('warehouse.quantity', { material: materialLabel(t, m) })}
                        value={qty}
                        onChange={(e) => {
                          setQuantities({
                            ...quantities,
                            [m]: Math.max(0, Math.round(Number(e.target.value))),
                          });
                        }}
                        className="w-24 rounded border border-steel-500 bg-navy-950 px-2 py-1 text-right font-mono text-white"
                      />
                      <Button
                        variant="secondary"
                        className="!px-3 !py-1 text-sm"
                        disabled={qty <= 0 || cost > game.company.cash}
                        onClick={() => {
                          dispatch({ type: 'orderMaterial', material: m, quantity: qty });
                        }}
                      >
                        {formatMoney(lang, cost)}
                      </Button>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </Panel>

      <Panel title={t('warehouse.orders')}>
        {game.materialOrders.length === 0 ? (
          <p className="text-sm text-steel-400">{t('warehouse.noOrders')}</p>
        ) : (
          <ul className="flex flex-col gap-1 text-sm">
            {game.materialOrders.map((o) => (
              <li key={o.id} className="flex justify-between border-t border-navy-700 pt-1">
                <span className="text-white">
                  {formatNumber(lang, o.quantity)} {unitLabel(t, o.material)}{' '}
                  {materialLabel(t, o.material)}
                </span>
                <span className="font-mono text-steel-400">
                  {t('warehouse.arrives', { date: formatGameDate(lang, dayToDate(o.arrivalDay)) })}
                </span>
              </li>
            ))}
          </ul>
        )}
      </Panel>
    </main>
  );
}
