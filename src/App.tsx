import { useEffect } from 'react';
import { syncDocumentLang } from './i18n/langStore';
import { startClock } from './store/clock';
import { gameStore, useGame } from './store/gameStore';
import { TopBar } from './ui/components/TopBar';
import { DashboardScreen } from './ui/screens/DashboardScreen';
import { TitleScreen } from './ui/screens/TitleScreen';
import { useKeyboardShortcuts } from './ui/useKeyboardShortcuts';

function randomSeed(): number {
  return crypto.getRandomValues(new Uint32Array(1))[0] ?? 1;
}

export function App() {
  const inGame = useGame((s) => s.game !== null);
  const newGame = useGame((s) => s.newGame);

  useEffect(() => {
    syncDocumentLang();
    return startClock(gameStore);
  }, []);
  useKeyboardShortcuts();

  if (!inGame) {
    return (
      <TitleScreen
        onStart={(name) => {
          newGame(randomSeed(), name);
        }}
      />
    );
  }

  return (
    <div className="flex min-h-full flex-col">
      <TopBar />
      <DashboardScreen />
    </div>
  );
}
