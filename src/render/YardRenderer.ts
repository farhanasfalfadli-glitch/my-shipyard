import { Application, Container, Graphics, Sprite, type Texture } from 'pixi.js';
import { LAND_BLOCK_SIZE } from '../data/map';
import {
  blockOfTile,
  coverageTiles,
  footprint,
  isConnected,
  mapOf,
  projectProgress,
  type Facility,
  type CoverageType,
  type GameState,
  type LocationId,
  type Rect,
} from '../engine';
import { gridToScreen, rectCorners, screenToTile, TILE_H, TILE_W, type Point } from './iso';
import { makeTileTextures, tileVariant, TILE_ART_W, type TileKind } from './ground';
import { applyBaked, YardLife } from './life';
import { glowLevel, nightTint } from './lifeModel';
import { shipStage } from './models';
import { COLORS, OVERLAY_COLOR } from './palette';
import { ART_SCALE, imageTexture, SpriteBank } from './sprites';

interface FacilitySprites {
  body: Sprite;
  glow: Sprite;
  pool: Sprite;
}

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
  /** Tanah statis di-cache sebagai satu tekstur: ribuan petak tidak digambar ulang tiap frame. */
  private groundLayer = new Container();
  private overlayLayer = new Graphics();
  /** Genangan cahaya lampu di tanah (malam), tidak ikut ditint. */
  private poolsLayer = new Container();
  /** Sprite gedung (ditint malam) + sprite lampunya (tidak ditint), diurut kedalaman. */
  private buildingsLayer = new Container();
  private markers = new Graphics();
  private previewLayer = new Graphics();
  private bank = new SpriteBank();
  private tiles: Record<TileKind, Texture[]> | null = null;
  private poolTexture: Texture | null = null;
  private facilitySprites = new Map<string, FacilitySprites>();
  private tintKey = -1;
  private life: YardLife | null = null;
  private destroyed = false;
  private ready = false;
  private resizeObserver: ResizeObserver | null = null;
  private groundKey = '';
  private fittedLocation: string | null = null;
  private lastInput: RenderInput | null = null;
  private panning: { start: Point; origin: Point; moved: boolean; button: number } | null = null;
  /** Batas gelap malam 0..1 (layar judul memakai senja, bukan malam pekat). */
  private maxNight = 1;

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
    const life = new YardLife(this.bank);
    this.life = life;
    this.tiles = makeTileTextures();
    this.poolTexture = lightPoolTexture();
    this.buildingsLayer.sortableChildren = true;
    this.poolsLayer.blendMode = 'add';
    this.world.addChild(
      this.groundLayer,
      this.overlayLayer,
      this.poolsLayer,
      life.actorsLayer,
      this.buildingsLayer,
      life.cranesLayer,
      this.markers,
      this.previewLayer,
    );
    this.app.stage.addChild(this.world, life.screenLayer);
    let frames = 0;
    this.app.ticker.add((ticker) => {
      life.update(Math.min(0.1, ticker.deltaMS / 1000), this.app.screen);
      this.applyNight(Math.min(life.night, this.maxNight));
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
    this.bank.destroy();
  }

  /** Zoom & posisi awal: seluruh lahan milik terlihat di tengah kanvas. */
  fitMap(width: number, height: number): void {
    const mapW = ((width + height) * TILE_W) / 2;
    const mapH = ((width + height) * TILE_H) / 2;
    const fit = Math.min(this.app.screen.width / mapW, this.app.screen.height / mapH) * 0.95;
    this.centerOn(width / 2, height / 2, Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, fit)));
  }

  /** Batasi frame rate (layar judul tidak perlu 60 fps). */
  setMaxFps(fps: number): void {
    if (this.ready) this.app.ticker.maxFPS = fps;
  }

  setMaxNight(level: number): void {
    this.maxNight = level;
  }

  /** Taruh petak (gx,gy) di titik layar `anchorX` (0 = kiri, 1 = kanan) secara horizontal. */
  centerOn(gx: number, gy: number, zoom = 0.75, anchorX = 0.5): void {
    if (!this.ready) return;
    const p = gridToScreen(gx, gy);
    this.world.scale.set(zoom);
    this.world.position.set(
      this.app.screen.width * anchorX - p.x * zoom,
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
    const tiles = this.tiles;
    if (!tiles) return;
    const map = mapOf(input.game, input.locationId);
    const roads = new Set(map.roads);
    const owned = new Set(map.ownedBlocks);
    const layer = this.groundLayer;
    for (const child of layer.removeChildren()) child.destroy();
    const isRoad = (x: number, y: number) =>
      x >= 0 && y >= 0 && x < map.width && y < map.height && roads.has(y * map.width + x);
    for (let y = 0; y < map.height; y++) {
      for (let x = 0; x < map.width; x++) {
        let kind: TileKind;
        if (x >= map.landWidth) kind = 'water';
        else if (x === map.gate.x && y === map.gate.y) kind = 'gate';
        else if (isRoad(x, y)) {
          const h = isRoad(x - 1, y) || isRoad(x + 1, y);
          const v = isRoad(x, y - 1) || isRoad(x, y + 1);
          kind = h && !v ? 'roadX' : v && !h ? 'roadY' : 'road';
        } else if (!owned.has(blockOfTile(map, x, y))) kind = 'locked';
        else if (x === map.landWidth - 1) kind = 'quay';
        else kind = 'grass';
        const list = tiles[kind];
        const texture = list[tileVariant(x, y) % list.length] ?? list[0];
        if (!texture) continue;
        const sprite = new Sprite(texture);
        const p = gridToScreen(x, y);
        sprite.position.set(p.x - (TILE_ART_W / 2) * ART_SCALE, p.y);
        sprite.scale.set(ART_SCALE);
        layer.addChild(sprite);
      }
    }
    const g = new Graphics();
    // Batas lahan milik.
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
    // Dinding dermaga: laut tampak lebih rendah dari daratan.
    const qa = gridToScreen(map.landWidth, 0);
    const qb = gridToScreen(map.landWidth, map.height);
    g.poly([qa.x, qa.y, qb.x, qb.y, qb.x, qb.y + 10, qa.x, qa.y + 10]).fill(0x6f767e);
    g.moveTo(qa.x, qa.y + 10)
      .lineTo(qb.x, qb.y + 10)
      .stroke({ width: 2, color: 0xeaf6ff, alpha: 0.7 });
    // Potongan diorama di tepi depan peta: tanah berlapis dan laut.
    const depth = 90;
    for (let x = 0; x < map.width; x++) {
      const a = gridToScreen(x, map.height);
      const b = gridToScreen(x + 1, map.height);
      const sea = x >= map.landWidth;
      const bands = sea
        ? [0x6fb0ea, 0x2e70be, 0x1f5596, 0x163e72]
        : [0x4c8a30, 0x8a5f3c, 0x7a5233, 0x5b3b24];
      const stops = [0, 6, 30, 60, depth];
      for (let i = 0; i < bands.length; i++) {
        const t0 = stops[i] ?? 0;
        const t1 = stops[i + 1] ?? depth;
        g.poly([a.x, a.y + t0, b.x, b.y + t0, b.x, b.y + t1, a.x, a.y + t1]).fill(bands[i] ?? 0);
      }
    }
    for (let y = 0; y < map.height; y++) {
      const a = gridToScreen(map.width, y);
      const b = gridToScreen(map.width, y + 1);
      const bands = [0x5a9ad6, 0x245e9f, 0x1a4b85, 0x123563];
      const stops = [0, 6, 30, 60, depth];
      for (let i = 0; i < bands.length; i++) {
        const t0 = stops[i] ?? 0;
        const t1 = stops[i + 1] ?? depth;
        g.poly([a.x, a.y + t0, b.x, b.y + t0, b.x, b.y + t1, a.x, a.y + t1]).fill(bands[i] ?? 0);
      }
    }
    layer.addChild(g);
    if (layer.isCachedAsTexture) layer.updateCacheTexture();
    else layer.cacheAsTexture({ resolution: 0.5, scaleMode: 'nearest' });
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

  /** Sprite 3D tiap fasilitas (dipanggang sekali per jenis/ukuran/level/tahap kapal). */
  private drawBuildings(input: RenderInput): void {
    const { game } = input;
    const seen = new Set<string>();
    const m = this.markers;
    m.clear();
    for (const f of game.facilities) {
      if (f.locationId !== input.locationId || f.id === input.hiddenFacilityId) continue;
      seen.add(f.id);
      const r = footprint(f);
      const building = f.constructionDaysLeft > 0;
      const project = game.projects.find((p) => p.status === 'active' && p.berthId === f.id);
      const baked = this.bank.facility(
        f.kind,
        r.w,
        r.h,
        f.level,
        building,
        project ? shipStage(projectProgress(project)) : null,
      );
      const s = this.spritesFor(f);
      const p = gridToScreen(r.x, r.y);
      const depth = r.x + r.w + r.y + r.h;
      applyBaked(s.body, baked);
      s.body.position.set(p.x, p.y);
      s.body.zIndex = depth;
      if (baked.glow) {
        s.glow.texture = baked.glow;
        s.glow.anchor.copyFrom(s.body.anchor);
        s.glow.scale.set(ART_SCALE);
        s.glow.position.set(p.x, p.y);
        s.glow.zIndex = depth + 0.01;
        s.glow.visible = true;
      } else s.glow.visible = false;
      const front = gridToScreen(r.x + r.w / 2, r.y + r.h);
      s.pool.position.set(front.x, front.y);
      s.pool.scale.set(Math.max(1, (r.w + r.h) / 3));
      s.pool.visible = !building;
      if (building) this.outline(m, r, 0xff7a1a, 2);
      else if (!isConnected(game, f)) this.outline(m, r, COLORS.invalid, 2);
      if (f.id === input.selectedFacilityId) this.outline(m, r, COLORS.selection, 3);
    }
    for (const [id, s] of this.facilitySprites) {
      if (seen.has(id)) continue;
      s.body.destroy();
      s.glow.destroy();
      s.pool.destroy();
      this.facilitySprites.delete(id);
    }
    this.tintKey = -1;
  }

  private spritesFor(f: Facility): FacilitySprites {
    let s = this.facilitySprites.get(f.id);
    if (!s) {
      const pool = new Sprite(this.poolTexture ?? undefined);
      pool.anchor.set(0.5);
      s = { body: new Sprite(), glow: new Sprite(), pool };
      this.buildingsLayer.addChild(s.body, s.glow);
      this.poolsLayer.addChild(pool);
      this.facilitySprites.set(f.id, s);
    }
    return s;
  }

  private outline(g: Graphics, r: Rect, color: number, width: number): void {
    const [a, b, c, d] = rectCorners(r.x, r.y, r.w, r.h);
    g.poly([a.x, a.y, b.x, b.y, c.x, c.y, d.x, d.y]).stroke({ width, color });
  }

  /** Gelapkan adegan saat malam; lampu & genangan cahaya tidak ikut digelapkan. */
  private applyNight(level: number): void {
    const key = Math.round(level * 48);
    if (key === this.tintKey) return;
    this.tintKey = key;
    const tint = nightTint(level);
    this.groundLayer.tint = tint;
    this.overlayLayer.tint = tint;
    if (this.life) {
      this.life.actorsLayer.tint = tint;
      this.life.cranesLayer.tint = tint;
    }
    for (const s of this.facilitySprites.values()) s.body.tint = tint;
    const glow = glowLevel(level);
    for (const s of this.facilitySprites.values()) s.glow.alpha = glow;
    this.poolsLayer.alpha = glow * 0.85;
    this.poolsLayer.visible = glow > 0;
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

/** Tekstur genangan cahaya kuning hangat (elips isometrik). */
function lightPoolTexture(): Texture {
  const w = 64;
  const h = 32;
  const data = new Uint8ClampedArray(w * h * 4);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const dx = (x + 0.5 - w / 2) / (w / 2);
      const dy = (y + 0.5 - h / 2) / (h / 2);
      const q = Math.max(0, 1 - Math.hypot(dx, dy));
      const o = (y * w + x) * 4;
      data[o] = 255;
      data[o + 1] = 200;
      data[o + 2] = 120;
      data[o + 3] = Math.round(q * q * 150);
    }
  }
  const t = imageTexture(w, h, data);
  t.source.scaleMode = 'linear';
  return t;
}

export { TILE_H, TILE_W };
