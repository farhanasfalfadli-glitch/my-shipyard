import { useEffect, useEffectEvent, useMemo, useRef, useState } from 'react';
import { BUILD_MENU, FACILITIES } from '../../data/facilities';
import { LAND_UNLOCK_LEVEL, ROAD_COST_USD } from '../../data/map';
import {
  blockOfTile,
  blockRect,
  buildCost,
  facilityUnlockLevel,
  isFacilityUnlocked,
  landBlocker,
  landCost,
  facilityAtTile,
  mapOf,
  placementError,
  roadError,
  sizeOf,
  tileIndex,
  type CoverageType,
  type FacilityKind,
  type GameState,
  type LocationId,
  type LandBlocker,
  type PlacementError,
  type RoadError,
} from '../../engine';
import { formatMoney } from '../../i18n';
import { useLang } from '../../i18n/langStore';
import { lPath, type Point } from '../../render/iso';
import { YardRenderer, type Preview } from '../../render/YardRenderer';
import { useGame } from '../../store/gameStore';
import { useUi, type Tool } from '../../store/uiStore';
import { FacilityPanel } from '../components/FacilityPanel';
import { LocationPicker } from '../components/LocationPicker';
import { useActiveLocation } from '../useActiveLocation';

const OVERLAYS: readonly CoverageType[] = ['power', 'air', 'hse', 'health', 'food', 'leisure'];

interface Interaction {
  preview: Preview | null;
  error: PlacementError | RoadError | null;
  landError?: LandBlocker | null;
  cost: number;
}

/** Hitung pratinjau & validasi untuk alat aktif (validasi oleh engine). */
function computeInteraction(
  game: GameState,
  location: LocationId,
  tool: Tool,
  hover: Point | null,
  roadStart: Point | null,
): Interaction {
  const none = { preview: null, error: null, cost: 0 };
  if (!hover) return none;
  if (tool.mode === 'build' || tool.mode === 'move') {
    const kind =
      tool.mode === 'build'
        ? tool.kind
        : game.facilities.find((f) => f.id === tool.facilityId)?.kind;
    if (!kind) return none;
    const ignore = tool.mode === 'move' ? tool.facilityId : null;
    const error = placementError(game, location, kind, hover.x, hover.y, tool.rotated, ignore);
    const cost = tool.mode === 'build' ? buildCost(kind) : 0;
    const enoughCash = cost <= game.company.cash;
    return {
      preview: {
        tiles: [{ x: hover.x, y: hover.y, ...sizeOf(kind, tool.rotated) }],
        valid: error === null && enoughCash,
      },
      error,
      cost,
    };
  }
  if (tool.mode === 'road') {
    const tiles = roadTiles(game, location, roadStart ?? hover, hover);
    const error = tiles.length === 0 ? null : roadError(game, location, tiles);
    const cost = tiles.length * ROAD_COST_USD;
    return {
      preview: {
        tiles: lPath(roadStart ?? hover, hover).map((p) => ({ ...p, w: 1, h: 1 })),
        valid: error === null && cost <= game.company.cash,
      },
      error,
      cost,
    };
  }
  if (tool.mode === 'land') {
    const map = mapOf(game, location);
    if (hover.x < 0 || hover.y < 0 || hover.x >= map.width || hover.y >= map.height) return none;
    const block = blockOfTile(map, hover.x, hover.y);
    const landError = landBlocker(game, location, block);
    return {
      preview: { tiles: [blockRect(map, block)], valid: landError === null },
      error: null,
      landError,
      cost: map.ownedBlocks.includes(block) ? 0 : landCost(map),
    };
  }
  if (tool.mode === 'bulldoze') {
    return { preview: { tiles: [{ ...hover, w: 1, h: 1 }], valid: false }, error: null, cost: 0 };
  }
  return none;
}

/** Petak jalan baru di sepanjang jalur L (petak yang sudah jalan dilewati). */
function roadTiles(game: GameState, location: LocationId, from: Point, to: Point): Point[] {
  const map = mapOf(game, location);
  const roads = new Set(map.roads);
  const path = lPath(from, to);
  // Mulai dari ujung yang menempel jaringan agar tiap petak menyambung.
  const ordered = roads.has(tileIndex(map, to.x, to.y)) ? [...path].reverse() : path;
  return ordered.filter((p) => !roads.has(tileIndex(map, p.x, p.y)));
}

export function ShipyardScreen() {
  const { lang, t } = useLang();
  const game = useGame((s) => s.game);
  const dispatch = useGame((s) => s.dispatch);
  const { tool, overlay, selectedFacilityId, setTool, rotate, setOverlay, select } = useUi();
  const hostRef = useRef<HTMLDivElement>(null);
  const rendererRef = useRef<YardRenderer | null>(null);
  const [hover, setHover] = useState<Point | null>(null);
  const [roadStart, setRoadStart] = useState<Point | null>(null);
  const [failed, setFailed] = useState(false);
  const location = useActiveLocation(game);

  const interaction = useMemo(
    () => (game ? computeInteraction(game, location, tool, hover, roadStart) : null),
    [game, location, tool, hover, roadStart],
  );

  // Effect event: renderer dibuat sekali, tetapi selalu memanggil handler dengan state terkini.
  const onPointerDown = useEffectEvent((tile: Point) => {
    if (tool.mode === 'road') setRoadStart(tile);
  });
  const onPointerUp = useEffectEvent((tile: Point) => {
    if (!game) return;
    if (tool.mode === 'select') {
      select(facilityAtTile(game, location, tile.x, tile.y)?.id ?? null);
    } else if (tool.mode === 'build') {
      dispatch({
        type: 'build',
        kind: tool.kind,
        x: tile.x,
        y: tile.y,
        rotated: tool.rotated,
        locationId: location,
      });
    } else if (tool.mode === 'move') {
      dispatch({
        type: 'moveFacility',
        facilityId: tool.facilityId,
        x: tile.x,
        y: tile.y,
        rotated: tool.rotated,
      });
      setTool({ mode: 'select' });
    } else if (tool.mode === 'road') {
      const tiles = roadTiles(game, location, roadStart ?? tile, tile);
      if (tiles.length > 0) dispatch({ type: 'buildRoad', tiles, locationId: location });
      setRoadStart(null);
    } else if (tool.mode === 'land') {
      const map = mapOf(game, location);
      dispatch({ type: 'buyLand', block: blockOfTile(map, tile.x, tile.y), locationId: location });
    } else {
      dispatch({ type: 'removeRoad', x: tile.x, y: tile.y, locationId: location });
    }
  });

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;
    const renderer = new YardRenderer({
      onHover: setHover,
      onPointerDown: (tile) => {
        onPointerDown(tile);
      },
      onPointerUp: (tile) => {
        onPointerUp(tile);
      },
    });
    rendererRef.current = renderer;
    renderer.init(host).catch(() => {
      setFailed(true);
    });
    return () => {
      renderer.destroy();
      rendererRef.current = null;
    };
  }, []);

  useEffect(() => {
    if (!game) return;
    rendererRef.current?.render({
      game,
      locationId: location,
      overlay,
      selectedFacilityId,
      hiddenFacilityId: tool.mode === 'move' ? tool.facilityId : null,
      preview: interaction?.preview ?? null,
    });
  }, [game, location, overlay, selectedFacilityId, tool, interaction]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target?.closest('input, textarea, select')) return;
      const r = rendererRef.current;
      if (e.key === 'r' || e.key === 'R') rotate();
      else if (e.key === 'Escape') {
        setTool({ mode: 'select' });
        setRoadStart(null);
        select(null);
      } else if (e.key === 'ArrowLeft') r?.panBy(40, 0);
      else if (e.key === 'ArrowRight') r?.panBy(-40, 0);
      else if (e.key === 'ArrowUp') r?.panBy(0, 40);
      else if (e.key === 'ArrowDown') r?.panBy(0, -40);
      else if (e.key === '+' || e.key === '=') r?.zoomBy(1.15);
      else if (e.key === '-') r?.zoomBy(1 / 1.15);
      else return;
      e.preventDefault();
    };
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('keydown', onKey);
    };
  }, [rotate, setTool, select]);

  if (!game) return null;
  const selected = game.facilities.find((f) => f.id === selectedFacilityId);
  const toolButton = (active: boolean) =>
    `w-full rounded px-2 py-1.5 text-left text-sm transition-colors ${
      active ? 'bg-safety-500 font-semibold text-navy-950' : 'text-steel-300 hover:bg-navy-700'
    }`;

  return (
    <main className="flex min-h-0 flex-1">
      <aside
        aria-label={t('yard.buildMenu')}
        className="flex w-60 shrink-0 flex-col gap-3 overflow-y-auto border-r border-navy-700 bg-navy-950 p-3"
      >
        <LocationPicker game={game} />
        <div className="flex flex-col gap-1">
          <button
            type="button"
            aria-pressed={tool.mode === 'select'}
            className={toolButton(tool.mode === 'select')}
            onClick={() => {
              setTool({ mode: 'select' });
            }}
          >
            {t('yard.tool.select')}
          </button>
          <button
            type="button"
            aria-pressed={tool.mode === 'road'}
            className={toolButton(tool.mode === 'road')}
            onClick={() => {
              setTool({ mode: 'road' });
              select(null);
            }}
          >
            {t('yard.tool.road', { costUsd: formatMoney(lang, ROAD_COST_USD) })}
          </button>
          <button
            type="button"
            aria-pressed={tool.mode === 'bulldoze'}
            className={toolButton(tool.mode === 'bulldoze')}
            onClick={() => {
              setTool({ mode: 'bulldoze' });
              select(null);
            }}
          >
            {t('yard.tool.bulldoze')}
          </button>
          <button
            type="button"
            aria-pressed={tool.mode === 'land'}
            className={toolButton(tool.mode === 'land')}
            onClick={() => {
              setTool({ mode: 'land' });
              select(null);
            }}
          >
            {t('yard.tool.land')}
          </button>
        </div>
        {BUILD_MENU.map((group) => (
          <div key={group.category}>
            <h3 className="mb-1 text-xs font-semibold tracking-wider text-steel-400 uppercase">
              {t(`yard.category.${group.category}`)}
            </h3>
            <ul className="flex flex-col gap-1">
              {group.kinds.map((kind: FacilityKind) => {
                const data = FACILITIES[kind];
                const active = tool.mode === 'build' && tool.kind === kind;
                const unlocked = isFacilityUnlocked(game, kind);
                return (
                  <li key={kind}>
                    <button
                      type="button"
                      aria-pressed={active}
                      disabled={!unlocked}
                      className={`${toolButton(active)} disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:bg-transparent`}
                      onClick={() => {
                        setTool({ mode: 'build', kind, rotated: false });
                        select(null);
                      }}
                    >
                      <span className="block">{t(`facility.${kind}`)}</span>
                      <span
                        className={`block text-xs ${active ? 'text-navy-900' : 'text-steel-400'}`}
                      >
                        {unlocked ? (
                          <>
                            {formatMoney(lang, data.buildCostUsd)} ·{' '}
                            {t('tender.days', { days: data.buildDays })} · {data.width}×
                            {data.height}
                          </>
                        ) : (
                          t('yard.locked', { level: facilityUnlockLevel(kind) })
                        )}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </aside>

      <div className="relative min-w-0 flex-1">
        <div ref={hostRef} className="absolute inset-0 overflow-hidden" data-testid="yard-canvas" />
        {failed && (
          <p className="absolute inset-0 flex items-center justify-center p-6 text-center text-steel-300">
            {t('yard.renderFailed')}
          </p>
        )}
        <div className="pointer-events-none absolute inset-x-3 top-3 flex flex-wrap items-start justify-between gap-2">
          <div
            className="pointer-events-auto rounded bg-navy-950/90 px-3 py-2 text-sm"
            aria-live="polite"
          >
            <StatusLine tool={tool} interaction={interaction} roadStart={roadStart} />
          </div>
          <div
            role="group"
            aria-label={t('yard.overlay')}
            className="pointer-events-auto flex flex-wrap gap-1 rounded bg-navy-950/90 p-1"
          >
            {OVERLAYS.map((type) => (
              <button
                key={type}
                type="button"
                aria-pressed={overlay === type}
                onClick={() => {
                  setOverlay(overlay === type ? null : type);
                }}
                className={`rounded px-2 py-1 text-xs ${overlay === type ? 'bg-steel-300 font-semibold text-navy-950' : 'text-steel-300 hover:bg-navy-700'}`}
              >
                {t(`coverage.${type}`)}
              </button>
            ))}
          </div>
        </div>
        <p className="pointer-events-none absolute bottom-2 left-3 rounded bg-navy-950/80 px-2 py-1 text-xs text-steel-400">
          {t('yard.controls')}
        </p>
      </div>

      {selected && <FacilityPanel game={game} facility={selected} />}
    </main>
  );
}

function StatusLine({
  tool,
  interaction,
  roadStart,
}: {
  tool: Tool;
  interaction: Interaction | null;
  roadStart: Point | null;
}) {
  const { lang, t } = useLang();
  if (tool.mode === 'select')
    return <span className="text-steel-300">{t('yard.hint.select')}</span>;
  if (tool.mode === 'bulldoze')
    return <span className="text-steel-300">{t('yard.hint.bulldoze')}</span>;
  if (tool.mode === 'land') {
    const landError = interaction?.landError ?? null;
    return (
      <span className="flex flex-wrap gap-x-3">
        <span className="text-white">{t('yard.hint.land')}</span>
        {interaction?.cost ? (
          <span className="font-mono text-steel-300">
            {t('yard.land.cost', { costUsd: formatMoney(lang, interaction.cost) })}
          </span>
        ) : null}
        {landError && (
          <span className="font-semibold text-danger-400">
            {t(`yard.land.blocked.${landError}`, { level: LAND_UNLOCK_LEVEL })}
          </span>
        )}
      </span>
    );
  }
  const label =
    tool.mode === 'road'
      ? roadStart
        ? t('yard.hint.roadDrag')
        : t('yard.hint.road')
      : t('yard.hint.build', {
          name: t(tool.mode === 'build' ? `facility.${tool.kind}` : 'yard.tool.move'),
        });
  return (
    <span className="flex flex-wrap gap-x-3">
      <span className="text-white">{label}</span>
      {interaction?.cost ? (
        <span className="font-mono text-steel-300">{formatMoney(lang, interaction.cost)}</span>
      ) : null}
      {interaction?.error && (
        <span className="font-semibold text-danger-400">
          {t(`yard.error.${interaction.error}`)}
        </span>
      )}
    </span>
  );
}
