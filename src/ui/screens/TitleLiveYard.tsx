import { useEffect, useRef, useState } from 'react';
import { STARTING_LOCATION } from '../../data/economy';
import { showcaseState } from '../../render/showcase';
import { YardRenderer } from '../../render/YardRenderer';

/** Kamera melayang pelan di atas galangan pamer (petak grid & zoom). */
const CAMERA = { gx: 30, gy: 21, swayX: 4, swayY: 2, anchorX: 0.62 } as const;
/** Senja paling gelap: lampu jendela menyala tetapi galangan tetap terlihat. */
const MAX_NIGHT = 0.6;
const SLICE_MS = 12;
const TITLE_FPS = 30;

/**
 * Latar layar judul: galangan hidup yang digambar renderer game sendiri (pekerja, crane,
 * kapal di dok, siang-malam). Dimuat terpisah (hanya bila GPU sungguhan) agar PixiJS tidak masuk bundle awal.
 */
export function TitleLiveYard() {
  const hostRef = useRef<HTMLDivElement>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;
    const noop = () => undefined;
    const renderer = new YardRenderer({ onHover: noop, onPointerDown: noop, onPointerUp: noop });
    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let frame = 0;
    let alive = true;
    const start = performance.now();
    const zoom = () => Math.min(1.3, Math.max(0.6, host.clientWidth / 1300));
    const place = (now: number) => {
      const t = still ? 0 : (now - start) / 1000;
      renderer.centerOn(
        CAMERA.gx + Math.sin(t * 0.035) * CAMERA.swayX,
        CAMERA.gy + Math.sin(t * 0.023 + 1) * CAMERA.swayY,
        zoom(),
        CAMERA.anchorX,
      );
      if (alive && !still) frame = requestAnimationFrame(place);
    };
    const full = showcaseState();
    const total = full.facilities.length;
    let shown = 0;
    let timer = 0;
    const draw = () => {
      renderer.render({
        game: { ...full, facilities: full.facilities.slice(0, shown) },
        locationId: STARTING_LOCATION,
        overlay: null,
        selectedFacilityId: null,
        hiddenFacilityId: null,
        preview: null,
      });
    };
    // Memanggang sprite 3D berat (±1 dtk total): dicicil ±12 ms per giliran agar menu
    // tetap responsif; latar muncul setelah semua gedung siap.
    const bakeSlice = () => {
      if (!alive) return;
      const sliceStart = performance.now();
      while (shown < total && performance.now() - sliceStart < SLICE_MS) {
        shown++;
        draw();
      }
      if (shown < total) {
        timer = window.setTimeout(bakeSlice, 0);
        return;
      }
      setReady(true);
    };
    timer = window.setTimeout(() => {
      renderer
        .init(host)
        .then(() => {
          if (!alive) return;
          renderer.setMaxNight(MAX_NIGHT);
          renderer.setMaxFps(TITLE_FPS);
          draw();
          place(performance.now());
          bakeSlice();
        })
        .catch(noop);
    }, 120);
    return () => {
      alive = false;
      window.clearTimeout(timer);
      cancelAnimationFrame(frame);
      renderer.destroy();
    };
  }, []);

  return (
    <div
      ref={hostRef}
      aria-hidden="true"
      data-testid="title-backdrop"
      data-ready={ready}
      data-live="true"
      className={`pointer-events-none absolute inset-0 transition-opacity duration-1000 ${ready ? 'opacity-100' : 'opacity-0'}`}
    />
  );
}
