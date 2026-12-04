import { useState } from 'react';
import { HEDGE_MAX_TONS, HEDGE_OPTIONS, LOAN_TIERS } from '../../data/finance';
import {
  dailyInterest,
  dayToDate,
  hedgeCost,
  loanAvailable,
  headquartersRegion,
  loanRate,
} from '../../engine';
import { formatGameDate, formatMoney, formatNumber, formatPercent } from '../../i18n';
import { useLang } from '../../i18n/langStore';
import { useGame } from '../../store/gameStore';
import { Button } from './Button';
import { Panel } from './Panel';

const LOAN_STEP_USD = 100_000;

/** Pinjaman bank 3 tier (brief §3.10). */
export function LoansPanel() {
  const { lang, t } = useLang();
  const game = useGame((s) => s.game);
  const dispatch = useGame((s) => s.dispatch);
  const [amounts, setAmounts] = useState<Record<number, number>>({});
  if (!game) return null;

  return (
    <Panel title={t('finance.loans')}>
      <ul className="flex flex-col gap-3">
        {LOAN_TIERS.map((tier, index) => {
          const available = loanAvailable(game, index);
          const amount = Math.min(amounts[index] ?? LOAN_STEP_USD * 10, available);
          const locked = available === 0;
          return (
            <li
              key={index}
              data-testid="loan-tier"
              className="rounded border border-navy-700 bg-navy-900 p-3 text-sm"
            >
              <p className="flex justify-between gap-2">
                <span className="font-semibold text-white">
                  {t('loan.tier', { tier: index + 1 })}
                </span>
                <span>{t('loan.rate', { rate: formatPercent(lang, loanRate(game, index)) })}</span>
              </p>
              <p className="text-xs text-steel-400">
                {locked && tier.minReputation > 0
                  ? t('loan.locked', {
                      min: tier.minReputation,
                      region: t(`region.${headquartersRegion(game)}`),
                    })
                  : t('loan.available', { amountUsd: formatMoney(lang, available) })}
              </p>
              {!locked && (
                <div className="mt-2 flex gap-2">
                  <input
                    type="number"
                    min={LOAN_STEP_USD}
                    max={available}
                    step={LOAN_STEP_USD}
                    value={amount}
                    aria-label={t('loan.amount', { tier: index + 1 })}
                    onChange={(e) => {
                      const n = Math.floor(Number(e.target.value) || 0);
                      setAmounts((a) => ({ ...a, [index]: Math.max(0, n) }));
                    }}
                    className="min-w-0 flex-1 rounded border border-navy-700 bg-navy-950 px-2 py-1 font-mono text-white"
                  />
                  <Button
                    className="!px-3 !py-1 text-sm"
                    disabled={amount <= 0 || amount > available}
                    onClick={() => {
                      dispatch({ type: 'takeLoan', tier: index, amountUsd: amount });
                    }}
                  >
                    {t('loan.take')}
                  </Button>
                </div>
              )}
            </li>
          );
        })}
      </ul>

      <h3 className="mt-4 mb-2 text-sm font-semibold text-white">{t('loan.active')}</h3>
      {game.loans.length === 0 ? (
        <p className="text-sm text-steel-400">{t('loan.none')}</p>
      ) : (
        <>
          <ul className="flex flex-col gap-2 text-sm">
            {game.loans.map((loan) => {
              const pay = Math.min(loan.principalUsd, Math.max(0, game.company.cash));
              return (
                <li key={loan.id} data-testid="loan" className="flex items-center gap-2">
                  <span className="flex-1">
                    {t('loan.row', {
                      tier: loan.tier + 1,
                      amountUsd: formatMoney(lang, loan.principalUsd),
                      rate: formatPercent(lang, loan.ratePerYear),
                    })}
                  </span>
                  <Button
                    variant="secondary"
                    className="!px-3 !py-1 text-sm"
                    disabled={pay <= 0}
                    onClick={() => {
                      dispatch({ type: 'repayLoan', loanId: loan.id, amountUsd: pay });
                    }}
                  >
                    {t('loan.repay', { amountUsd: formatMoney(lang, pay) })}
                  </Button>
                </li>
              );
            })}
          </ul>
          <p className="mt-2 text-xs text-steel-400">
            {t('loan.dailyInterest', { amountUsd: formatMoney(lang, dailyInterest(game)) })}
          </p>
        </>
      )}
    </Panel>
  );
}

/** Hedging harga baja (kontrak harga tetap). */
export function HedgePanel() {
  const { lang, t } = useLang();
  const game = useGame((s) => s.game);
  const dispatch = useGame((s) => s.dispatch);
  const [tons, setTons] = useState(500);
  const [days, setDays] = useState(HEDGE_OPTIONS[0]?.days ?? 90);
  if (!game) return null;
  const cost = hedgeCost(game, tons, days);

  return (
    <Panel title={t('hedge.heading')}>
      <p className="mb-3 text-sm text-steel-400">
        {t('hedge.note', { priceUsd: formatMoney(lang, game.market.steelPrice) })}
      </p>
      <div className="flex flex-wrap items-end gap-2 text-sm">
        <label className="flex flex-col gap-1">
          <span className="text-steel-400">{t('hedge.tons')}</span>
          <input
            type="number"
            min={1}
            max={HEDGE_MAX_TONS}
            value={tons}
            onChange={(e) => {
              setTons(
                Math.max(1, Math.min(HEDGE_MAX_TONS, Math.floor(Number(e.target.value) || 1))),
              );
            }}
            className="w-28 rounded border border-navy-700 bg-navy-950 px-2 py-1 font-mono text-white"
          />
        </label>
        <label className="flex flex-col gap-1">
          <span className="text-steel-400">{t('hedge.days')}</span>
          <select
            value={days}
            onChange={(e) => {
              setDays(Number(e.target.value));
            }}
            className="rounded border border-navy-700 bg-navy-950 px-2 py-1 text-white"
          >
            {HEDGE_OPTIONS.map((o) => (
              <option key={o.days} value={o.days}>
                {t('hedge.daysOption', { days: o.days, percent: formatPercent(lang, o.premium) })}
              </option>
            ))}
          </select>
        </label>
        <Button
          className="!px-3 !py-1.5 text-sm"
          disabled={cost === null || cost > game.company.cash}
          onClick={() => {
            dispatch({ type: 'buyHedge', tons, days });
          }}
        >
          {t('hedge.buy', { costUsd: formatMoney(lang, cost ?? 0) })}
        </Button>
      </div>

      <h3 className="mt-4 mb-2 text-sm font-semibold text-white">{t('hedge.active')}</h3>
      {game.hedges.length === 0 ? (
        <p className="text-sm text-steel-400">{t('hedge.none')}</p>
      ) : (
        <ul className="flex flex-col gap-1 text-sm">
          {game.hedges.map((h) => (
            <li key={h.id} data-testid="hedge">
              {t('hedge.row', {
                tons: formatNumber(lang, h.tons),
                priceUsd: formatMoney(lang, h.priceUsd),
                date: formatGameDate(lang, dayToDate(h.expiresDay)),
              })}
            </li>
          ))}
        </ul>
      )}
    </Panel>
  );
}
