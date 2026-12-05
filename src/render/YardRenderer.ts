import { Application, Container, Graphics } from 'pixi.js';
import { FACILITIES } from '../data/facilities';
import { LAND_BLOCK_SIZE } from '../data/map';
import {
  blockOfTile,
  coverageTiles,
  footprint,
  isConnected,
  mapOf,
  projectProgress,
  type CoverageType,
  type GameState,
  type LocationId,
  type Rect,
} from '../engine';
import { gridToScreen, rectCorners, screenToTile, TILE_H, TILE_W, type Point } from './iso';
import { YardLife } from './life';
import { BUILDING_STYLE, COLORS, OVERLAY_COLOR, shade } from './palette';

/** Pratinjau mode bangun: petak yang akan diisi dan apakah valid. */
export interface Preview {
  tiles: Rect[];
  valid: boolean;
}

export interface RenderInput {
  game: GameState;
  locationId: LocationId;
  overlay: CoverageType | null;
  selectedFacilityId: string | null;
  hiddenFacilityId: string | null;
  preview: Preview | null;
}

export interface RendererCallbacks {
  onHover: (tile: Point | null) => void;
  onPointerDown: (tile: Point) => void;
  onPointerUp: (tile: Point) => void;
}

const MIN_ZOOM = 0.2;
const MAX_ZOOM = 2.5;

/**
 * Peta galangan isometrik dengan PixiJS. Hanya MEMBACA state; semua aksi dikirim lewat callback.
 */
export class YardRenderer {
  private app = new Application();
  private world = new Container();
  private ground = new Graphics();
  /** Tanah statis di-cache sebagai satu tekstur: ribuan petak tidak digambar ulang tiap frame. */
  private groundLayer = new Container();
  private overlayLayer = new Graphics();
  private buildings = new Graphics();
  private previewLayer = new Graphics();
  private life: YardLife | null = null;
  private destroyed = false;
  private ready = false;
  private resizeObserver: ResizeObserver | null = null;
  private groundKey = '';
  private fittedLocation: string | null = null;
  private lastInput: RenderInput | null = null;
  private panning: { start: Point; origin: Point; moved: boolean; button: number } | null = null;

  constructor(private readonly callbacks: RendererCallbacks) {}

  async init(host: HTMLElement): Promise<void> {
    await this.app.init({
      background: COLORS.background,
      resizeTo: host,
      antialias: true,
      autoDensity: true,
      resolution: Math.min(2, window.devicePixelRatio || 1),
    });
    if (this.destroyed) {
      this.app.destroy(true);
      return;
    }
    host.appendChild(this.app.canvas);
    this.app.canvas.setAttribute('aria-hidden', 'true');
    const life = new YardLife(this.app.renderer);
    this.life = life;
    this.groundLayer.addChild(this.ground);
    this.world.addChild(
      this.groundLayer,
      this.overlayLayer,
      life.actorsLayer,
      this.buildings,
      life.cranesLayer,
      life.lightsLayer,
      this.previewLayer,
    );
    this.app.stage.addChild(this.world, life.screenLayer);
    let frames = 0;
    this.app.ticker.add((ticker) => {
      life.update(Math.min(0.1, ticker.deltaMS / 1000), this.app.screen);
      // Jumlah objek bergerak untuk uji performa E2E (diperbarui ±2× per detik).
      if (++frames % 30 === 0) host.dataset['moving'] = String(life.movingCount);
    });
    this.app.stage.eventMode = 'static';
    this.app.stage.hitArea = this.app.screen;
    this.bindInput();
    this.ready = true;
    // `resizeTo` hanya mendengar resize jendela; panel samping juga mengubah ukuran host.
    this.resizeObserver = new ResizeObserver(() => {
      if (!this.destroyed) this.app.resize();
    });
    this.resizeObserver.observe(host);
    if (this.lastInput) this.render(this.lastInput);
  }

  destroy(): void {
    this.destroyed = true;
    this.resizeObserver?.disconnect();
    this.life?.destroy();
    if (this.ready) this.app.destroy(true, { children: true });
  }

  /** Zoom & posisi awal: seluruh lahan milik terlihat di tengah kanvas. */
  fitMap(width: number, height: number): void {
    const mapW = ((width + height) * TILE_W) / 2;
    const mapH = ((width + height) * TILE_H) / 2;
    const fit = Math.min(this.app.screen.width / mapW, this.app.screen.height / mapH) * 0.95;
    this.centerOn(width / 2, height / 2, Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, fit)));
  }

  centerOn(gx: number, gy: number, zoom = 0.75): void {
    const p = gridToScreen(gx, gy);
    this.world.scale.set(zoom);
    this.world.position.set(
      this.app.screen.width / 2 - p.x * zoom,
      this.app.screen.height / 2 - p.y * zoom,
    );
  }

  render(input: RenderInput): void {
    this.lastInput = input;
    if (!this.ready) return;
    const map = mapOf(input.game, input.locationId);
    if (this.fittedLocation !== input.locationId) {
      this.fittedLocation = input.locationId;
      const ownedRows =
        Math.floor(Math.max(...map.ownedBlocks) / Math.ceil(map.width / LAND_BLOCK_SIZE)) + 1;
      this.fitMap(map.width, Math.min(map.height, ownedRows * LAND_BLOCK_SIZE));
    }
    const key = `${input.locationId}:${String(map.width)}x${String(map.height)}:${map.roads.join(',')}:${map.ownedBlocks.join(',')}`;
    if (key !== this.groundKey) {
      this.groundKey = key;
      this.drawGround(input);
    }
    this.life?.sync(input.game, input.locationId);
    this.drawOverlay(input);
    this.drawBuildings(input);
    this.drawPreview(input.preview);
  }

  // ------------------------------------------------------------------ gambar

  private diamond(
    g: Graphics,
    x: number,
    y: number,
    w: number,
    h: number,
    color: number,
    alpha = 1,
  ): void {
    const [a, b, c, d] = rectCorners(x, y, w, h);
    g.poly([a.x, a.y, b.x, b.y, c.x, c.y, d.x, d.y]).fill({ color, alpha });
  }

  private drawGround(input: RenderInput): void {
    const map = mapOf(input.game, input.locationId);
    const roads = new Set(map.roads);
    const owned = new Set(map.ownedBlocks);
    const g = this.ground;
    g.clear();
    for (let y = 0; y < map.height; y++) {
      for (let x = 0; x < map.width; x++) {
        const water = x >= map.landWidth;
        const alt = (x + y) % 2 === 0;
        const mine = owned.has(blockOfTile(map, x, y));
        const color = water
          ? alt
            ? COLORS.water
            : COLORS.waterAlt
          : !mine
            ? alt
              ? COLORS.landLocked
              : COLORS.landLockedAlt
            : alt
              ? COLORS.land
              : COLORS.landAlt;
        this.diamond(g, x, y, 1, 1, color);
        if (roads.has(y * map.width + x)) {
          this.diamond(g, x, y, 1, 1, COLORS.road);
        }
      }
    }
    // Batas lahan milik (garis di tepi blok milik yang berbatasan dengan blok lain).
    const cols = Math.ceil(map.width / LAND_BLOCK_SIZE);
    for (const b of map.ownedBlocks) {
      const bx = (b % cols) * LAND_BLOCK_SIZE;
      const by = Math.floor(b / cols) * LAND_BLOCK_SIZE;
      const bw = Math.min(LAND_BLOCK_SIZE, map.landWidth - bx);
      if (bw <= 0) continue;
      if (!owned.has(b + cols) && by + LAND_BLOCK_SIZE < map.height) {
        const p = gridToScreen(bx, by + LAND_BLOCK_SIZE);
        const q = gridToScreen(bx + bw, by + LAND_BLOCK_SIZE);
        g.moveTo(p.x, p.y).lineTo(q.x, q.y).stroke({ width: 2, color: COLORS.blockEdge });
      }
    }
    // Garis pantai.
    const top = gridToScreen(map.landWidth, 0);
    const bottom = gridToScreen(map.landWidth, map.height);
    g.moveTo(top.x, top.y).lineTo(bottom.x, bottom.y).stroke({ width: 3, color: COLORS.shore });
    // Gerbang.
    this.diamond(g, map.gate.x, map.gate.y, 1, 1, COLORS.gate);
    if (this.groundLayer.isCachedAsTexture) this.groundLayer.updateCacheTexture();
    else this.groundLayer.cacheAsTexture({ antialias: true });
  }

  private drawOverlay(input: RenderInput): void {
    const g = this.overlayLayer;
    g.clear();
    if (!input.overlay) return;
    const map = mapOf(input.game, input.locationId);
    const covered = coverageTiles(input.game, input.locationId, input.overlay);
    for (const index of covered) {
      this.diamond(
        g,
        index % map.width,
        Math.floor(index / map.width),
        1,
        1,
        OVERLAY_COLOR[input.overlay],
        0.28,
      );
    }
  }

  private drawBox(g: Graphics, r: Rect, height: number, color: number, alpha: number): void {
    const [a, b, c, d] = rectCorners(r.x, r.y, r.w, r.h);
    // Sisi kiri-depan (d→c) dan kanan-depan (c→b), lalu atap.
    g.poly([d.x, d.y, c.x, c.y, c.x, c.y - height, d.x, d.y - height]).fill({
      color: shade(color, 0.7),
      alpha,
    });
    g.poly([c.x, c.y, b.x, b.y, b.x, b.y - height, c.x, c.y - height]).fill({
      color: shade(color, 0.85),
      alpha,
    });
    g.poly([a.x, a.y - height, b.x, b.y - height, c.x, c.y - height, d.x, d.y - height]).fill({
      color,
      alpha,
    });
  }

  private outline(g: Graphics, r: Rect, height: number, color: number, width: number): void {
    const [a, b, c, d] = rectCorners(r.x, r.y, r.w, r.h);
    g.poly([a.x, a.y - height, b.x, b.y - height, c.x, c.y - height, d.x, d.y - height]).stroke({
      width,
      color,
    });
  }

  private drawShip(g: Graphics, r: Rect, progress: number): void {
    // Lambung memanjang ke arah laut (sumbu x), tumbuh mengikuti progres.
    const along = r.w >= r.h;
    const length = Math.max(1.5, (along ? r.w : r.h) * (0.35 + 0.6 * progress));
    const beam = Math.max(1, (along ? r.h : r.w) * 0.5);
    const hull: Rect = along
      ? { x: r.x + r.w - length - 0.3, y: r.y + (r.h - beam) / 2, w: length, h: beam }
      : { x: r.x + (r.w - beam) / 2, y: r.y + r.h - length - 0.3, w: beam, h: length };
    this.drawBox(g, hull, 6 + 14 * progress, COLORS.hull, 1);
    const deck: Rect = { x: hull.x + 0.2, y: hull.y + 0.15, w: hull.w * 0.3, h: hull.h * 0.7 };
    if (progress > 0.5) this.drawBox(g, deck, 20 + 14 * progress, COLORS.hullDeck, 1);
  }

  private drawBuildings(input: RenderInput): void {
    const g = this.buildings;
    g.clear();
    const { game } = input;
    const list = game.facilities
      .filter((f) => f.locationId === input.locationId && f.id !== input.hiddenFacilityId)
      .map((f) => ({ f, r: footprint(f) }))
      .sort((p, q) => p.r.x + p.r.w + p.r.y + p.r.h - (q.r.x + q.r.w + q.r.y + q.r.h));
    for (const { f, r } of list) {
      const style = BUILDING_STYLE[f.kind];
      const building = f.constructionDaysLeft > 0;
      const height = style.height * (FACILITIES[f.kind].waterfront ? 1 : 0.85 + 0.15 * f.level);
      this.drawBox(g, r, height, style.color, building ? 0.45 : 1);
      if (f.kind === 'park') this.drawTrees(g, r);
      if (building) this.outline(g, r, height, 0xff7a1a, 2);
      else if (!isConnected(game, f)) this.outline(g, r, height, COLORS.invalid, 2);
      if (f.id === input.selectedFacilityId) this.outline(g, r, height, COLORS.selection, 3);
      const project = game.projects.find((p) => p.status === 'active' && p.berthId === f.id);
      if (project) this.drawShip(g, r, projectProgress(project));
    }
  }

  private drawTrees(g: Graphics, r: Rect): void {
    for (const [dx, dy] of [
      [0.5, 0.5],
      [r.w - 0.5, r.h - 0.5],
      [0.5, r.h - 0.5],
    ] as const) {
      const p = gridToScreen(r.x + dx, r.y + dy);
      g.circle(p.x, p.y - 10, 8).fill(0x1f7a35);
    }
  }

  private drawPreview(preview: Preview | null): void {
    const g = this.previewLayer;
    g.clear();
    if (!preview) return;
    const color = preview.valid ? COLORS.valid : COLORS.invalid;
    for (const r of preview.tiles) {
      this.diamond(g, r.x, r.y, r.w, r.h, color, 0.45);
      const [a, b, c, d] = rectCorners(r.x, r.y, r.w, r.h);
      g.poly([a.x, a.y, b.x, b.y, c.x, c.y, d.x, d.y]).stroke({ width: 2, color });
    }
  }

  // ------------------------------------------------------------------ input

  private tileAt(clientX: number, clientY: number): Point {
    const local = this.world.toLocal({ x: clientX, y: clientY });
    return screenToTile(local.x, local.y);
  }

  private bindInput(): void {
    const stage = this.app.stage;
    const canvas = this.app.canvas;
    canvas.addEventListener('contextmenu', (e) => {
      e.preventDefault();
    });
    stage.on('pointerdown', (e) => {
      this.panning = {
        start: { x: e.global.x, y: e.global.y },
        origin: { x: this.world.x, y: this.world.y },
        moved: false,
        button: e.button,
      };
      if (e.button === 0) this.callbacks.onPointerDown(this.tileAt(e.global.x, e.global.y));
    });
    stage.on('pointermove', (e) => {
      const pan = this.panning;
      // Geser peta dengan tombol kanan/tengah.
      if (pan && pan.button !== 0) {
        pan.moved = true;
        this.world.position.set(
          pan.origin.x + e.global.x - pan.start.x,
          pan.origin.y + e.global.y - pan.start.y,
        );
        return;
      }
      this.callbacks.onHover(this.tileAt(e.global.x, e.global.y));
    });
    const end = (e: { global: Point; button: number }) => {
      const pan = this.panning;
      this.panning = null;
      if (pan?.button === 0) this.callbacks.onPointerUp(this.tileAt(e.global.x, e.global.y));
    };
    stage.on('pointerup', end);
    stage.on('pointerupoutside', end);
    stage.on('pointerleave', () => {
      this.callbacks.onHover(null);
    });
    canvas.addEventListener(
      'wheel',
      (e) => {
        e.preventDefault();
        const rect = canvas.getBoundingClientRect();
        const mouse = { x: e.clientX - rect.left, y: e.clientY - rect.top };
        const before = this.world.toLocal(mouse);
        const zoom = Math.min(
          MAX_ZOOM,
          Math.max(MIN_ZOOM, this.world.scale.x * (e.deltaY < 0 ? 1.1 : 0.9)),
        );
        this.world.scale.set(zoom);
        const after = this.world.toGlobal(before);
        this.world.position.set(this.world.x + mouse.x - after.x, this.world.y + mouse.y - after.y);
      },
      { passive: false },
    );
  }

  /** Geser kamera dengan keyboard (aksesibilitas). */
  panBy(dx: number, dy: number): void {
    this.world.position.set(this.world.x + dx, this.world.y + dy);
  }

  zoomBy(factor: number): void {
    const center = { x: this.app.screen.width / 2, y: this.app.screen.height / 2 };
    const before = this.world.toLocal(center);
    this.world.scale.set(Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, this.world.scale.x * factor)));
    const after = this.world.toGlobal(before);
    this.world.position.set(this.world.x + center.x - after.x, this.world.y + center.y - after.y);
  }
}

export { TILE_H, TILE_W };
