import { useState } from 'react';
import { OWNERS } from '../../data/owners';
import { SHIPS } from '../../data/ships';
import {
  bidBlocker,
  bidLimits,
  isBidWithinLimits,
  shipResearchRequirement,
  tenderRegion,
  winChance,
  type ContractKind,
  type GameState,
  type Tender,
} from '../../engine';
import { formatMoney, formatNumber } from '../../i18n';
import { useLang } from '../../i18n/langStore';
import { useGame } from '../../store/gameStore';
import { Button } from '../components/Button';
import { Panel } from '../components/Panel';
import { repairLabel, shipLabel } from '../format';
import { Term } from '../components/Term';

type KindFilter = 'all' | ContractKind;
const KIND_FILTERS: readonly KindFilter[] = ['all', 'newbuild', 'repair'];

export function TendersScreen() {
  const { t } = useLang();
  const game = useGame((s) => s.game);
  const [kind, setKind] = useState<KindFilter>('all');
  const [biddableOnly, setBiddableOnly] = useState(false);
  if (!game) return null;
  const tenders = game.tenders
    .filter((x) => kind === 'all' || x.kind === kind)
    .filter((x) => !biddableOnly || bidBlocker(game, x) === null)
    .sort((a, b) => a.expiresDay - b.expiresDay);
  return (
    <main className="mx-auto w-full max-w-6xl p-4">
      <Panel
        title={t('tender.heading')}
        actions={
          <div
            role="group"
            aria-label={t('tender.filter.label')}
            className="flex flex-wrap items-center gap-2 text-sm"
          >
            {KIND_FILTERS.map((k) => (
              <button
                key={k}
                type="button"
                aria-pressed={kind === k}
                onClick={() => {
                  setKind(k);
                }}
                className={`rounded px-2 py-1 ${
                  kind === k ? 'bg-safety-500 text-navy-950' : 'text-steel-300 hover:text-white'
                }`}
              >
                {t(`tender.filter.${k}`)}
              </button>
            ))}
            <label className="ml-2 flex items-center gap-1 text-steel-300">
              <input
                type="checkbox"
                checked={biddableOnly}
                onChange={(e) => {
                  setBiddableOnly(e.target.checked);
                }}
              />
              {t('tender.filter.biddable')}
            </label>
          </div>
        }
      >
        {game.tenders.length === 0 ? (
          <p className="text-sm text-steel-400">{t('tender.empty')}</p>
        ) : tenders.length === 0 ? (
          <p className="text-sm text-steel-400">{t('tender.noMatch')}</p>
        ) : (
          <ul className="flex flex-col gap-3">
            {tenders.map((tender) => (
              <TenderCard key={tender.id} game={game} tender={tender} />
            ))}
          </ul>
        )}
      </Panel>
    </main>
  );
}

function TenderCard({ game, tender }: { game: GameState; tender: Tender }) {
  const { lang, t } = useLang();
  const [open, setOpen] = useState(false);
  const owner = OWNERS.find((o) => o.id === tender.ownerId);
  const blocker = bidBlocker(game, tender);
  const region = tenderRegion(tender);

  let blockerText: string | null = null;
  if (blocker === 'facility') {
    blockerText = t('tender.blocked.facility', {
      berth: t(`facility.${SHIPS[tender.shipType].requiredBerth}`),
    });
  } else if (blocker === 'reputation') {
    blockerText = t('tender.blocked.reputation', {
      min: tender.minReputation,
      region: t(`region.${region}`),
    });
  } else if (blocker === 'research') {
    const req = shipResearchRequirement(tender.shipType);
    blockerText = t('tender.blocked.research', { research: req ? t(`research.${req.id}`) : '' });
  } else if (blocker === 'closed') {
    blockerText = t('tender.blocked.closed');
  }

  return (
    <li className="rounded-md border border-navy-700 bg-navy-900 p-3" data-testid="tender">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="font-semibold text-white">
            <span
              className={`mr-2 rounded px-1.5 py-0.5 text-xs font-bold ${
                tender.kind === 'repair'
                  ? 'bg-sea-500 text-navy-950'
                  : 'bg-safety-500 text-navy-950'
              }`}
            >
              {t(`kind.${tender.kind}`)}
            </span>
            {shipLabel(t, tender.shipType)}{' '}
            <span className="font-normal text-steel-400">· {SHIPS[tender.shipType].sizeLabel}</span>
          </p>
          {tender.repairType && (
            <p className="text-sm text-steel-300">
              <Term
                label={repairLabel(t, tender.repairType)}
                hint={t(`glossary.repair.${tender.repairType}`)}
              />
            </p>
          )}
          <p className="text-sm text-steel-400">
            {owner?.name} · {owner?.country} · {t(`region.${region}`)} ·{' '}
            {t('tender.competitors', { count: tender.competitorBids.length })}
          </p>
        </div>
        <dl className="grid grid-cols-3 gap-x-5 text-sm">
          <dt className="text-steel-400">{t('tender.reference')}</dt>
          <dt className="text-steel-400">{t('tender.duration')}</dt>
          <dt className="text-steel-400">{t('tender.penalty')}</dt>
          <dd className="font-mono text-white">{formatMoney(lang, tender.referencePriceUsd)}</dd>
          <dd className="font-mono text-white">
            {t('tender.days', { days: tender.durationDays })}
          </dd>
          <dd className="font-mono text-white">
            {t('tender.perDay', { amountUsd: formatMoney(lang, tender.penaltyPerDayUsd) })}
          </dd>
        </dl>
      </div>

      <div className="mt-2 flex flex-wrap items-center gap-3 text-sm">
        <span className="text-steel-400">
          {t('tender.closesIn', { days: tender.expiresDay - game.day })}
        </span>
        {tender.bid && (
          <span className="font-semibold text-safety-400">
            {t('tender.yourBid', {
              priceUsd: formatMoney(lang, tender.bid.priceUsd),
              days: tender.bid.durationDays,
            })}
          </span>
        )}
        {blockerText ? (
          <span className="text-warn-400">{blockerText}</span>
        ) : (
          <Button
            variant="secondary"
            className="ml-auto !px-3 !py-1 text-sm"
            aria-expanded={open}
            onClick={() => {
              setOpen(!open);
            }}
          >
            {open ? t('tender.close') : t('tender.open')}
          </Button>
        )}
      </div>

      {open && !blockerText && <BidForm game={game} tender={tender} />}
    </li>
  );
}

function BidForm({ game, tender }: { game: GameState; tender: Tender }) {
  const { lang, t } = useLang();
  const dispatch = useGame((s) => s.dispatch);
  const limits = bidLimits(tender);
  const [percent, setPercent] = useState(
    tender.bid ? Math.round((tender.bid.priceUsd / tender.referencePriceUsd) * 100) : 100,
  );
  const [days, setDays] = useState(tender.bid?.durationDays ?? tender.durationDays);
  const priceUsd = Math.min(
    limits.maxPriceUsd,
    Math.max(limits.minPriceUsd, Math.round((tender.referencePriceUsd * percent) / 100)),
  );
  const bid = { priceUsd, durationDays: days };
  const valid = isBidWithinLimits(tender, bid);
  const chance = valid ? winChance(game, tender, bid) : 0;
  const priceId = `price-${tender.id}`;
  const daysId = `days-${tender.id}`;

  return (
    <div className="mt-3 grid gap-3 border-t border-navy-700 pt-3 sm:grid-cols-3">
      <div>
        <label htmlFor={priceId} className="text-sm text-steel-300">
          {t('tender.bidPrice')}
        </label>
        <p className="font-mono text-lg font-bold text-white">{formatMoney(lang, priceUsd)}</p>
        <input
          id={priceId}
          type="range"
          min={50}
          max={150}
          value={percent}
          onChange={(e) => {
            setPercent(Number(e.target.value));
          }}
          className="w-full accent-safety-500"
        />
        <p className="text-xs text-steel-400">{t('tender.ofReference', { percent })}</p>
      </div>
      <div>
        <label htmlFor={daysId} className="text-sm text-steel-300">
          {t('tender.bidDays')}
        </label>
        <input
          id={daysId}
          type="number"
          min={limits.minDays}
          max={limits.maxDays}
          value={days}
          onChange={(e) => {
            setDays(Math.round(Number(e.target.value)));
          }}
          className="mt-1 w-full rounded-md border border-steel-500 bg-navy-950 px-3 py-2 font-mono text-white"
        />
        {!valid && (
          <p className="mt-1 text-xs text-danger-400">
            {t('tender.invalid', {
              minUsd: formatMoney(lang, limits.minPriceUsd),
              maxUsd: formatMoney(lang, limits.maxPriceUsd),
              minDays: limits.minDays,
              maxDays: limits.maxDays,
            })}
          </p>
        )}
      </div>
      <div className="flex flex-col gap-2">
        <p className="text-sm text-steel-300">{t('tender.chance')}</p>
        <p className="font-mono text-2xl font-bold text-white" data-testid="win-chance">
          {formatNumber(lang, Math.round(chance * 100))}%
        </p>
        <div className="flex gap-2">
          <Button
            className="flex-1 !px-3 !py-2 text-sm"
            disabled={!valid}
            onClick={() => {
              dispatch({ type: 'bid', tenderId: tender.id, ...bid });
            }}
          >
            {tender.bid ? t('tender.update') : t('tender.submit')}
          </Button>
          {tender.bid && (
            <Button
              variant="secondary"
              className="!px-3 !py-2 text-sm"
              onClick={() => {
                dispatch({ type: 'withdrawBid', tenderId: tender.id });
              }}
            >
              {t('tender.withdraw')}
            </Button>
          )}
        </div>
        <p className="text-xs text-steel-400">{t('tender.resultNote')}</p>
      </div>
    </div>
  );
}
