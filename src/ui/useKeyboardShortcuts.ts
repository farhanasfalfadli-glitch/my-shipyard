import { useEffect } from 'react';
import { SPEEDS } from '../data/time';
import { gameStore } from '../store/gameStore';
import { useUi } from '../store/uiStore';

/** Spasi = jeda/lanjut, 1–4 = kecepatan, S = simpan (brief §5). */
export function useKeyboardShortcuts(): void {
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target?.closest('input, textarea, select, [contenteditable="true"]')) return;
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      // Dialog terbuka: waktu tidak boleh diubah dari keyboard.
      if (document.querySelector('[aria-modal="true"]')) return;
      const { game, togglePause, setSpeed } = gameStore.getState();
      if (!game) return;
      if (e.code === 'Space') {
        e.preventDefault();
        togglePause();
        return;
      }
      if (e.key === 's' || e.key === 'S') {
        e.preventDefault();
        setSpeed(0);
        useUi.getState().setDialog('save');
        return;
      }
      const index = ['1', '2', '3', '4'].indexOf(e.key);
      const speed = SPEEDS[index];
      if (speed !== undefined) setSpeed(speed);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
    };
  }, []);
}
