import { EVENT_AUTO_RESOLVE_DAYS } from '../../data/events';
import { BANKRUPTCY_DAYS } from '../../data/finance';
import { dayToDate, eventById, valuation } from '../../engine';
import { formatGameDate, formatMoney } from '../../i18n';
import { useLang } from '../../i18n/langStore';
import { useGame } from '../../store/gameStore';
import { useUi } from '../../store/uiStore';
import { eventEffectText } from '../format';
import { Button } from './Button';
import { Modal } from './Modal';

/** Event yang menunggu jawaban pemain (brief §3.12). */
export function EventModal() {
  const { lang, t } = useLang();
  const game = useGame((s) => s.game);
  const dispatch = useGame((s) => s.dispatch);
  const dialog = useUi((s) => s.dialog);
  const pending = game?.pendingEvent;
  const event = pending ? eventById(pending.id) : undefined;
  if (!game || !pending || !event || game.gameOver || dialog !== null) return null;

  const optionLabels = [t(`event.${event.id}.opt1`), t(`event.${event.id}.opt2`)];
  return (
    <Modal title={t(`event.${event.id}.title`)} testId="event-modal">
      <p className="text-steel-300">{t(`event.${event.id}.desc`)}</p>
      <ul className="mt-4 flex flex-col gap-2">
        {event.options.map((effects, index) => (
          <li key={index}>
            <button
              type="button"
              onClick={() => {
                dispatch({ type: 'answerEvent', optionIndex: index });
              }}
              className="w-full rounded-md border border-navy-700 bg-navy-800 p-3 text-left transition-colors hover:border-safety-500"
            >
              <span className="block font-semibold text-white">
                {optionLabels[index] ?? t('event.option', { n: index + 1 })}
              </span>
              <span className="mt-1 block text-sm text-steel-400">
                {effects.length === 0
                  ? t('effect.none')
                  : effects.map((e) => eventEffectText(t, lang, e)).join(' · ')}
              </span>
            </button>
          </li>
        ))}
      </ul>
      <p className="mt-3 text-xs text-steel-400">
        {t('event.autoResolve', {
          days: Math.max(0, pending.day + EVENT_AUTO_RESOLVE_DAYS - game.day),
        })}
      </p>
    </Modal>
  );
}

/** Kondisi kalah: kas negatif 60 hari berturut-turut. */
export function GameOverModal() {
  const { lang, t } = useLang();
  const game = useGame((s) => s.game);
  const quitToTitle = useGame((s) => s.quitToTitle);
  const dialog = useUi((s) => s.dialog);
  const setDialog = useUi((s) => s.setDialog);
  if (!game?.gameOver || dialog !== null) return null;

  return (
    <Modal title={t('gameOver.heading')} testId="game-over">
      <p className="text-steel-300">
        {t('gameOver.text', {
          company: game.company.name,
          days: BANKRUPTCY_DAYS,
          date: formatGameDate(lang, dayToDate(game.gameOver.day)),
        })}
      </p>
      <div className="mt-4 flex justify-end gap-2">
        <Button
          variant="secondary"
          className="!px-4 !py-2 text-sm"
          onClick={() => {
            setDialog('load');
          }}
        >
          {t('gameOver.load')}
        </Button>
        <Button className="!px-4 !py-2 text-sm" onClick={quitToTitle}>
          {t('gameOver.menu')}
        </Button>
      </div>
    </Modal>
  );
}

export function VictoryModal() {
  const { lang, t } = useLang();
  const game = useGame((s) => s.game);
  const quitToTitle = useGame((s) => s.quitToTitle);
  const dialog = useUi((s) => s.dialog);
  const seen = useUi((s) => s.victorySeen);
  const setSeen = useUi((s) => s.setVictorySeen);
  if (!game || game.victoryDay === null || seen || dialog !== null || game.gameOver) return null;
  const close = () => {
    setSeen(true);
  };

  return (
    <Modal title={t('victory.heading')} testId="victory" onClose={close}>
      <p className="text-steel-300">
        {t('victory.text', {
          company: game.company.name,
          valuationUsd: formatMoney(lang, valuation(game)),
          date: formatGameDate(lang, dayToDate(game.victoryDay)),
        })}
      </p>
      <div className="mt-4 flex justify-end gap-2">
        <Button variant="secondary" className="!px-4 !py-2 text-sm" onClick={quitToTitle}>
          {t('victory.menu')}
        </Button>
        <Button className="!px-4 !py-2 text-sm" onClick={close}>
          {t('victory.continue')}
        </Button>
      </div>
    </Modal>
  );
}
