import {
  Bar,
  CartesianGrid,
  ComposedChart,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { START_YEAR } from '../../data/time';
import { LEDGER_CATEGORIES, monthIndex, monthlyReport, profitAndLoss } from '../../engine';
import { formatMoney, formatMonth } from '../../i18n';
import { useLang } from '../../i18n/langStore';
import { useGame } from '../../store/gameStore';
import { HedgePanel, LoansPanel } from '../components/FinancePanels';
import { Panel } from '../components/Panel';

const AXIS = { fill: '#94a3b8', fontSize: 12 };
const TOOLTIP_STYLE = { backgroundColor: '#0b1628', border: '1px solid #1e3a5f', color: '#fff' };

export function FinanceScreen() {
  const { lang, t } = useLang();
  const game = useGame((s) => s.game);
  if (!game) return null;

  const current = monthIndex(game.day);
  const money = (v: unknown) => formatMoney(lang, typeof v === 'number' ? v : 0);
  const cashflow = monthlyReport(game).map((r) => ({
    label: formatMonth(lang, START_YEAR, r.month),
    income: r.income,
    expense: r.expense,
    cash: r.cashEnd,
  }));
  const thisMonth = profitAndLoss(game, current);
  const lastMonth = profitAndLoss(game, current - 1);
  const sum = (pnl: Record<string, number>) => Object.values(pnl).reduce((a, b) => a + b, 0);
  const firstHistoryMonth = current - game.market.steelHistory.length;
  const steel = game.market.steelHistory.map((price, i) => ({
    label: formatMonth(lang, START_YEAR, firstHistoryMonth + i),
    price,
  }));

  return (
    <main className="mx-auto grid w-full max-w-6xl gap-4 p-4 lg:grid-cols-2">
      <h1 className="sr-only">{t('finance.heading')}</h1>
      <Panel title={t('finance.cashflow')} className="lg:col-span-2">
        <div className="h-72" data-testid="cashflow-chart">
          <ResponsiveContainer width="100%" height="100%">
            <ComposedChart data={cashflow}>
              <CartesianGrid stroke="#1e3a5f" strokeDasharray="3 3" />
              <XAxis dataKey="label" tick={AXIS} />
              <YAxis yAxisId="flow" tick={AXIS} tickFormatter={money} width={90} />
              <YAxis
                yAxisId="cash"
                orientation="right"
                tick={AXIS}
                tickFormatter={money}
                width={90}
              />
              <Tooltip formatter={money} contentStyle={TOOLTIP_STYLE} />
              <Legend />
              <Bar
                isAnimationActive={false}
                yAxisId="flow"
                dataKey="income"
                name={t('finance.income')}
                fill="#14b8a6"
              />
              <Bar
                isAnimationActive={false}
                yAxisId="flow"
                dataKey="expense"
                name={t('finance.expense')}
                fill="#ef4444"
              />
              <Line
                isAnimationActive={false}
                yAxisId="cash"
                dataKey="cash"
                name={t('finance.cash')}
                stroke="#f97316"
                strokeWidth={2}
                dot={false}
              />
            </ComposedChart>
          </ResponsiveContainer>
        </div>
      </Panel>

      <Panel title={t('finance.pnl')}>
        <table className="w-full text-sm" data-testid="pnl">
          <thead className="text-left text-steel-400">
            <tr>
              <th className="py-1 font-medium">{t('finance.category')}</th>
              <th className="py-1 text-right font-medium">{t('finance.thisMonth')}</th>
              <th className="py-1 text-right font-medium">{t('finance.lastMonth')}</th>
            </tr>
          </thead>
          <tbody>
            {LEDGER_CATEGORIES.map((c) => (
              <tr key={c} className="border-t border-navy-700">
                <td className="py-1.5 text-white">{t(`ledger.${c}`)}</td>
                <td className="py-1.5 text-right font-mono">{money(thisMonth[c])}</td>
                <td className="py-1.5 text-right font-mono">{money(lastMonth[c])}</td>
              </tr>
            ))}
            <tr className="border-t-2 border-navy-700 font-semibold text-white">
              <td className="py-1.5">{t('finance.net')}</td>
              {[sum(thisMonth), sum(lastMonth)].map((v, i) => (
                <td
                  key={i}
                  className={`py-1.5 text-right font-mono ${v < 0 ? 'text-danger-400' : 'text-sea-500'}`}
                >
                  {money(v)}
                </td>
              ))}
            </tr>
          </tbody>
        </table>
      </Panel>

      <Panel title={t('finance.steel')}>
        {steel.length === 0 ? (
          <p className="text-sm text-steel-400">{t('finance.noHistory')}</p>
        ) : (
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={steel}>
                <CartesianGrid stroke="#1e3a5f" strokeDasharray="3 3" />
                <XAxis dataKey="label" tick={AXIS} />
                <YAxis tick={AXIS} tickFormatter={money} width={80} domain={['auto', 'auto']} />
                <Tooltip formatter={money} contentStyle={TOOLTIP_STYLE} />
                <Line
                  isAnimationActive={false}
                  dataKey="price"
                  stroke="#f97316"
                  strokeWidth={2}
                  dot={false}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        )}
      </Panel>
      <LoansPanel />
      <HedgePanel />
    </main>
  );
}
