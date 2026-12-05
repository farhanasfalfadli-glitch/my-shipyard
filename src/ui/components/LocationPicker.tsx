import { LOCATIONS } from '../../data/locations';
import type { GameState } from '../../engine';
import { useLang } from '../../i18n/langStore';
import { useUi } from '../../store/uiStore';
import { useActiveLocation } from '../useActiveLocation';

/** Pemilih lokasi galangan (hanya tampil bila punya lebih dari satu lokasi). */
export function LocationPicker({ game, className = '' }: { game: GameState; className?: string }) {
  const { t } = useLang();
  const setLocation = useUi((s) => s.setLocation);
  const active = useActiveLocation(game);
  if (game.locations.length < 2) return null;
  return (
    <label className={`flex items-center gap-2 text-sm text-steel-300 ${className}`}>
      <span>{t('yard.location')}</span>
      <select
        value={active}
        onChange={(e) => {
          const id = game.locations.find((l) => l === e.target.value);
          if (id) setLocation(id);
        }}
        className="rounded border border-navy-700 bg-navy-900 px-2 py-1 text-white"
        data-testid="location-picker"
      >
        {game.locations.map((id) => (
          <option key={id} value={id}>
            {LOCATIONS[id].name}
          </option>
        ))}
      </select>
    </label>
  );
}
