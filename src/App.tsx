import { lazy, Suspense, useEffect, useState } from 'react';
import type { MessageKey } from './i18n';
import { syncDocumentLang, useLang } from './i18n/langStore';
import { startClock } from './store/clock';
import { gameStore, useGame } from './store/gameStore';
import { watchNotifications } from './store/notifications';
import { watchAutosave } from './store/saves';
import { useUi } from './store/uiStore';
import { EventModal, GameOverModal, VictoryModal } from './ui/components/GameModals';
import { TutorialCard } from './ui/components/TutorialCard';
import { audio } from './ui/audio';
import { SaveDialog } from './ui/components/SaveDialog';
import { Toasts } from './ui/components/Toasts';
import { TopBar } from './ui/components/TopBar';
import { DashboardScreen } from './ui/screens/DashboardScreen';
import { DepartmentsScreen } from './ui/screens/DepartmentsScreen';
import { ProjectsScreen } from './ui/screens/ProjectsScreen';
import { ResearchScreen } from './ui/screens/ResearchScreen';
import { TendersScreen } from './ui/screens/TendersScreen';
import { TitleScreen } from './ui/screens/TitleScreen';
import { WarehouseScreen } from './ui/screens/WarehouseScreen';
import { WorkforceScreen } from './ui/screens/WorkforceScreen';
import { WorldScreen } from './ui/screens/WorldScreen';
import { useKeyboardShortcuts } from './ui/useKeyboardShortcuts';

// Layar berat dimuat terpisah: PixiJS (peta) dan Recharts (grafik).
const ShipyardScreen = lazy(() =>
  import('./ui/screens/ShipyardScreen').then((m) => ({ default: m.ShipyardScreen })),
);
const FinanceScreen = lazy(() =>
  import('./ui/screens/FinanceScreen').then((m) => ({ default: m.FinanceScreen })),
);

type Screen =
  | 'dashboard'
  | 'tenders'
  | 'shipyard'
  | 'projects'
  | 'departments'
  | 'warehouse'
  | 'workforce'
  | 'finance'
  | 'research'
  | 'world';

const SCREENS: readonly { id: Screen; label: MessageKey }[] = [
  { id: 'dashboard', label: 'nav.dashboard' },
  { id: 'tenders', label: 'nav.tenders' },
  { id: 'shipyard', label: 'nav.shipyard' },
  { id: 'projects', label: 'nav.projects' },
  { id: 'departments', label: 'nav.departments' },
  { id: 'warehouse', label: 'nav.warehouse' },
  { id: 'workforce', label: 'nav.workforce' },
  { id: 'finance', label: 'nav.finance' },
  { id: 'research', label: 'nav.research' },
  { id: 'world', label: 'nav.world' },
];

function randomSeed(): number {
  return crypto.getRandomValues(new Uint32Array(1))[0] ?? 1;
}

export function App() {
  const { t } = useLang();
  const inGame = useGame((s) => s.game !== null);
  const newGame = useGame((s) => s.newGame);
  const pushToasts = useUi((s) => s.pushToasts);
  const resetUi = useUi((s) => s.reset);
  const [screen, setScreen] = useState<Screen>('dashboard');

  useEffect(() => {
    syncDocumentLang();
    const stopClock = startClock(gameStore);
    const stopWatch = watchNotifications(gameStore, (events) => {
      pushToasts(events);
      audio.notify(events.some((e) => e.important) ? 'important' : 'info');
    });
    const unlock = () => {
      audio.unlock();
    };
    window.addEventListener('pointerdown', unlock);
    window.addEventListener('keydown', unlock);
    const stopAutosave = watchAutosave(gameStore);
    return () => {
      stopClock();
      stopWatch();
      stopAutosave();
      window.removeEventListener('pointerdown', unlock);
      window.removeEventListener('keydown', unlock);
    };
  }, [pushToasts]);
  useKeyboardShortcuts();
  useEffect(() => {
    audio.setAmbience(inGame);
  }, [inGame]);

  if (!inGame) {
    return (
      <>
        <TitleScreen
          onStart={(name, mode) => {
            setScreen('dashboard');
            resetUi();
            newGame(randomSeed(), name, mode);
          }}
        />
        <SaveDialog />
      </>
    );
  }

  return (
    <div className="flex h-full flex-col">
      <TopBar />
      <nav
        aria-label={t('app.title')}
        className="flex shrink-0 gap-1 overflow-x-auto border-b border-navy-700 bg-navy-950 px-4"
      >
        {SCREENS.map((item) => (
          <button
            key={item.id}
            type="button"
            aria-current={screen === item.id ? 'page' : undefined}
            onClick={() => {
              setScreen(item.id);
            }}
            className={`shrink-0 border-b-2 px-3 py-2 text-sm transition-colors ${
              screen === item.id
                ? 'border-safety-500 font-semibold text-white'
                : 'border-transparent text-steel-400 hover:text-white'
            }`}
          >
            {t(item.label)}
          </button>
        ))}
      </nav>
      <div
        key={screen}
        // Area gulir bisa difokus agar bisa digulir dengan keyboard (WCAG 2.1.1).
        tabIndex={screen === 'shipyard' ? undefined : 0}
        role={screen === 'shipyard' ? undefined : 'region'}
        aria-label={t(SCREENS.find((item) => item.id === screen)?.label ?? 'app.title')}
        className={`flex min-h-0 flex-1 ${screen === 'shipyard' ? '' : 'overflow-y-auto'}`}
      >
        <Suspense fallback={<p className="p-6 text-steel-400">{t('app.loading')}</p>}>
          {screen === 'dashboard' && <DashboardScreen />}
          {screen === 'tenders' && <TendersScreen />}
          {screen === 'shipyard' && <ShipyardScreen />}
          {screen === 'projects' && <ProjectsScreen />}
          {screen === 'departments' && <DepartmentsScreen />}
          {screen === 'warehouse' && <WarehouseScreen />}
          {screen === 'workforce' && <WorkforceScreen />}
          {screen === 'finance' && <FinanceScreen />}
          {screen === 'research' && <ResearchScreen />}
          {screen === 'world' && <WorldScreen />}
        </Suspense>
      </div>
      <Toasts />
      <TutorialCard onNavigate={setScreen} />
      <EventModal />
      <GameOverModal />
      <VictoryModal />
      <SaveDialog />
    </div>
  );
}
