import { useEffect, useState } from 'react';
import type { MessageKey } from './i18n';
import { syncDocumentLang, useLang } from './i18n/langStore';
import { startClock } from './store/clock';
import { gameStore, useGame } from './store/gameStore';
import { TopBar } from './ui/components/TopBar';
import { DashboardScreen } from './ui/screens/DashboardScreen';
import { ProjectsScreen } from './ui/screens/ProjectsScreen';
import { TendersScreen } from './ui/screens/TendersScreen';
import { TitleScreen } from './ui/screens/TitleScreen';
import { WarehouseScreen } from './ui/screens/WarehouseScreen';
import { useKeyboardShortcuts } from './ui/useKeyboardShortcuts';

type Tab = 'dashboard' | 'tenders' | 'projects' | 'warehouse';
const TABS: readonly { id: Tab; label: MessageKey }[] = [
  { id: 'dashboard', label: 'nav.dashboard' },
  { id: 'tenders', label: 'nav.tenders' },
  { id: 'projects', label: 'nav.projects' },
  { id: 'warehouse', label: 'nav.warehouse' },
];

function randomSeed(): number {
  return crypto.getRandomValues(new Uint32Array(1))[0] ?? 1;
}

export function App() {
  const { t } = useLang();
  const inGame = useGame((s) => s.game !== null);
  const newGame = useGame((s) => s.newGame);
  const [tab, setTab] = useState<Tab>('dashboard');

  useEffect(() => {
    syncDocumentLang();
    return startClock(gameStore);
  }, []);
  useKeyboardShortcuts();

  if (!inGame) {
    return (
      <TitleScreen
        onStart={(name) => {
          setTab('dashboard');
          newGame(randomSeed(), name);
        }}
      />
    );
  }

  return (
    <div className="flex min-h-full flex-col">
      <TopBar />
      <nav
        aria-label={t('app.title')}
        className="flex gap-1 border-b border-navy-700 bg-navy-950 px-4"
      >
        {TABS.map((item) => (
          <button
            key={item.id}
            type="button"
            aria-current={tab === item.id ? 'page' : undefined}
            onClick={() => {
              setTab(item.id);
            }}
            className={`border-b-2 px-4 py-2 text-sm transition-colors ${
              tab === item.id
                ? 'border-safety-500 font-semibold text-white'
                : 'border-transparent text-steel-400 hover:text-white'
            }`}
          >
            {t(item.label)}
          </button>
        ))}
      </nav>
      {tab === 'dashboard' && <DashboardScreen />}
      {tab === 'tenders' && <TendersScreen />}
      {tab === 'projects' && <ProjectsScreen />}
      {tab === 'warehouse' && <WarehouseScreen />}
    </div>
  );
}
