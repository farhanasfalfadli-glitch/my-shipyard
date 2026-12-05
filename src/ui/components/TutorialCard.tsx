import {
  TUTORIAL_FINISHED,
  TUTORIAL_OFF,
  TUTORIAL_STEPS,
  type TutorialScreen,
} from '../../data/tutorial';
import { formatNumber } from '../../i18n';
import { useLang } from '../../i18n/langStore';
import { useGame } from '../../store/gameStore';

/** Kartu tutorial mengambang (brief §5): 7 langkah, bisa dilewati, maju otomatis oleh engine. */
export function TutorialCard({ onNavigate }: { onNavigate: (screen: TutorialScreen) => void }) {
  const { lang, t } = useLang();
  const step = useGame((s) => s.game?.tutorialStep ?? TUTORIAL_OFF);
  const dispatch = useGame((s) => s.dispatch);
  if (step < 0) return null;
  const close = () => {
    dispatch({ type: 'setTutorial', step: TUTORIAL_OFF });
  };

  if (step >= TUTORIAL_FINISHED) {
    return (
      <aside
        aria-label={t('tutorial.heading')}
        data-testid="tutorial"
        className="fixed right-4 bottom-4 z-30 w-80 rounded-lg border border-sea-500 bg-navy-900 p-4 shadow-xl"
      >
        <h2 className="font-bold text-white">{t('tutorial.finished.title')}</h2>
        <p className="mt-2 text-sm text-steel-300">{t('tutorial.finished.text')}</p>
        <div className="mt-3 flex justify-end">
          <button
            type="button"
            onClick={close}
            className="rounded bg-safety-500 px-3 py-1.5 text-sm font-semibold text-navy-950 hover:bg-safety-400"
          >
            {t('tutorial.close')}
          </button>
        </div>
      </aside>
    );
  }

  const data = TUTORIAL_STEPS[step];
  if (!data) return null;
  return (
    <aside
      aria-label={t('tutorial.heading')}
      aria-live="polite"
      data-testid="tutorial"
      className="fixed right-4 bottom-4 z-30 w-80 rounded-lg border border-safety-500 bg-navy-900 p-4 shadow-xl"
    >
      <p className="text-xs font-semibold tracking-wider text-safety-400 uppercase">
        {t('tutorial.progress', {
          step: formatNumber(lang, step + 1),
          total: formatNumber(lang, TUTORIAL_STEPS.length),
        })}
      </p>
      <h2 className="mt-1 font-bold text-white">{t(`tutorial.${data.id}.title`)}</h2>
      <p className="mt-2 text-sm text-steel-300">{t(`tutorial.${data.id}.text`)}</p>
      <div className="mt-3 flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={close}
          className="text-xs text-steel-400 underline hover:text-white"
        >
          {t('tutorial.skip')}
        </button>
        <button
          type="button"
          onClick={() => {
            onNavigate(data.screen);
          }}
          className="rounded bg-safety-500 px-3 py-1.5 text-sm font-semibold text-navy-950 hover:bg-safety-400"
        >
          {t('tutorial.go', { screen: t(`nav.${data.screen}`) })}
        </button>
      </div>
    </aside>
  );
}
