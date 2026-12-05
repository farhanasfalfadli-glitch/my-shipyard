import { Container, Graphics, Sprite, type Renderer, type Texture } from 'pixi.js';
import { FACILITIES } from '../data/facilities';
import {
  footprint,
  isOperational,
  mapOf,
  type GameState,
  type LocationId,
  type YardMap,
} from '../engine';
import { gridToScreen } from './iso';
import {
  DAY_NIGHT_SECONDS,
  lifeTargets,
  nightLevel,
  NIGHT_MAX_ALPHA,
  RAIN_DROPS,
  VEHICLE_SPEED,
  WORKER_SPEED,
  type LifeTargets,
} from './lifeModel';
import { BUILDING_STYLE } from './palette';

/**
 * "Hidup di peta" (brief §3.1): pekerja & kendaraan bergerak di jaringan jalan, crane berayun,
 * siklus siang-malam, dan cuaca. Murni visual: hanya MEMBACA state; acak memakai Math.random
 * karena tidak memengaruhi simulasi.
 */

type ActorKind = 'worker' | 'forklift' | 'truck';

interface Actor {
  kind: ActorKind;
  sprite: Sprite;
  from: number;
  to: number;
  prev: number;
  t: number;
  speed: number;
}

interface Crane {
  x: number;
  y: number;
  height: number;
  phase: number;
  reach: number;
}

interface Drop {
  x: number;
  y: number;
  speed: number;
}

export class YardLife {
  readonly actorsLayer = new Container();
  readonly cranesLayer = new Graphics();
  readonly lightsLayer = new Graphics();
  /** Lapisan layar (tidak ikut zoom): gelap malam, tint panas, hujan. */
  readonly screenLayer = new Graphics();

  private actors: Actor[] = [];
  private textures: Record<ActorKind, Texture>;
  private map: YardMap | null = null;
  private roads: number[] = [];
  private roadSet = new Set<number>();
  private roadKey = '';
  private targets: LifeTargets = { workers: 0, vehicles: 0 };
  private cranes: Crane[] = [];
  private lights: { x: number; y: number }[] = [];
  private storm = false;
  private heat = false;
  private drops: Drop[] = [];
  private seconds = DAY_NIGHT_SECONDS * 0.25;
  private lastNight = -1;

  constructor(renderer: Renderer) {
    this.textures = {
      worker: renderer.generateTexture(
        new Graphics().circle(3, 3, 3).fill(0xffb000).rect(2, 6, 2, 4).fill(0x2f4b6e),
      ),
      forklift: renderer.generateTexture(
        new Graphics().rect(0, 2, 9, 6).fill(0xffd23f).rect(9, 0, 2, 8).fill(0x555555),
      ),
      truck: renderer.generateTexture(
        new Graphics().rect(0, 0, 14, 7).fill(0x9fb3cc).rect(14, 2, 5, 5).fill(0xd94b4b),
      ),
    };
  }

  get movingCount(): number {
    return this.actors.length;
  }

  /** Sinkronkan target dari state terbaru (dipanggil tiap render). */
  sync(game: GameState, locationId: LocationId): void {
    const map = mapOf(game, locationId);
    const key = `${locationId}:${map.roads.join(',')}`;
    if (key !== this.roadKey) {
      this.roadKey = key;
      this.map = map;
      this.roads = [...map.roads];
      this.roadSet = new Set(map.roads);
      for (const a of this.actors) this.placeRandomly(a);
    }
    this.targets = lifeTargets(game, locationId);
    this.storm =
      game.pendingEvent?.id === 'stormSeason' ||
      game.modifiers.some((m) => m.source === 'stormSeason');
    this.heat = game.modifiers.some((m) => m.source === 'heatwave');

    this.cranes = [];
    this.lights = [];
    for (const f of game.facilities) {
      if (f.locationId !== locationId || f.constructionDaysLeft > 0) continue;
      const r = footprint(f);
      const style = BUILDING_STYLE[f.kind];
      const height = style.height * (FACILITIES[f.kind].waterfront ? 1 : 0.85 + 0.15 * f.level);
      const top = gridToScreen(r.x + r.w / 2, r.y + r.h / 2);
      if ((f.kind === 'crane50' || f.kind === 'crane200') && isOperational(game, f)) {
        this.cranes.push({
          x: top.x,
          y: top.y - height,
          height,
          phase: (f.x * 7 + f.y * 13) % 10,
          reach: f.kind === 'crane200' ? 70 : 48,
        });
      } else if (height >= 16) {
        this.lights.push({ x: top.x, y: top.y - height });
      }
    }
    this.lastNight = -1;
  }

  /** Satu frame animasi; `dt` dalam detik nyata, `screen` = ukuran kanvas. */
  update(dt: number, screen: { width: number; height: number }): void {
    this.seconds += dt;
    this.reconcileActors();
    for (const a of this.actors) this.step(a, dt);
    this.drawCranes();
    this.drawSky(screen, dt);
  }

  // ---------------------------------------------------------------- aktor

  private reconcileActors(): void {
    const want = this.roads.length === 0 ? { workers: 0, vehicles: 0 } : this.targets;
    const count = (kind: 'worker' | 'vehicle') =>
      this.actors.filter((a) => (kind === 'worker') === (a.kind === 'worker')).length;
    let workers = count('worker');
    let vehicles = count('vehicle');
    while (workers < want.workers) {
      this.spawn('worker');
      workers++;
    }
    while (vehicles < want.vehicles) {
      this.spawn(Math.random() < 0.5 ? 'forklift' : 'truck');
      vehicles++;
    }
    if (workers > want.workers || vehicles > want.vehicles) {
      let dropWorkers = workers - want.workers;
      let dropVehicles = vehicles - want.vehicles;
      this.actors = this.actors.filter((a) => {
        const isWorker = a.kind === 'worker';
        if (isWorker && dropWorkers > 0) {
          dropWorkers--;
          a.sprite.destroy();
          return false;
        }
        if (!isWorker && dropVehicles > 0) {
          dropVehicles--;
          a.sprite.destroy();
          return false;
        }
        return true;
      });
    }
  }

  private spawn(kind: ActorKind): void {
    const sprite = new Sprite(this.textures[kind]);
    sprite.anchor.set(0.5, 1);
    this.actorsLayer.addChild(sprite);
    const actor: Actor = {
      kind,
      sprite,
      from: 0,
      to: 0,
      prev: -1,
      t: 0,
      speed: kind === 'worker' ? WORKER_SPEED * (0.7 + Math.random() * 0.6) : VEHICLE_SPEED,
    };
    this.placeRandomly(actor);
    this.actors.push(actor);
  }

  private placeRandomly(a: Actor): void {
    const tile = this.roads[Math.floor(Math.random() * this.roads.length)] ?? 0;
    a.from = tile;
    a.to = tile;
    a.prev = -1;
    a.t = 1;
  }

  private neighbours(tile: number): number[] {
    const map = this.map;
    if (!map) return [];
    const x = tile % map.width;
    const result: number[] = [];
    if (x > 0 && this.roadSet.has(tile - 1)) result.push(tile - 1);
    if (x < map.width - 1 && this.roadSet.has(tile + 1)) result.push(tile + 1);
    if (this.roadSet.has(tile - map.width)) result.push(tile - map.width);
    if (this.roadSet.has(tile + map.width)) result.push(tile + map.width);
    return result;
  }

  private step(a: Actor, dt: number): void {
    const map = this.map;
    if (!map) return;
    a.t += a.speed * dt;
    while (a.t >= 1) {
      a.t -= 1;
      a.prev = a.from;
      a.from = a.to;
      const options = this.neighbours(a.from);
      const forward = options.filter((n) => n !== a.prev);
      const pool = forward.length > 0 ? forward : options;
      a.to = pool[Math.floor(Math.random() * pool.length)] ?? a.from;
    }
    const fx = (a.from % map.width) + 0.5;
    const fy = Math.floor(a.from / map.width) + 0.5;
    const tx = (a.to % map.width) + 0.5;
    const ty = Math.floor(a.to / map.width) + 0.5;
    // Pekerja berjalan di tepi jalan, kendaraan di tengah.
    const offset = a.kind === 'worker' ? 0.28 : 0;
    const p = gridToScreen(fx + (tx - fx) * a.t + offset, fy + (ty - fy) * a.t - offset);
    a.sprite.position.set(p.x, p.y);
    a.sprite.scale.x = tx < fx || ty > fy ? -1 : 1;
  }

  // ---------------------------------------------------------------- crane & langit

  private drawCranes(): void {
    const g = this.cranesLayer;
    g.clear();
    for (const c of this.cranes) {
      // Boom berputar pelan bolak-balik, blok naik-turun di ujung kabel.
      const angle = Math.sin(this.seconds * 0.35 + c.phase) * 1.2;
      const tipX = c.x + Math.cos(angle) * c.reach;
      const tipY = c.y - 6 + Math.sin(angle) * c.reach * 0.5;
      const cable = 18 + Math.sin(this.seconds * 0.9 + c.phase) * 12;
      g.moveTo(c.x, c.y)
        .lineTo(tipX, tipY)
        .stroke({ width: 3, color: 0xffb000 })
        .moveTo(tipX, tipY)
        .lineTo(tipX, tipY + cable)
        .stroke({ width: 1, color: 0x222222 })
        .rect(tipX - 5, tipY + cable, 10, 6)
        .fill(0x8a96a8);
    }
  }

  private drawSky(screen: { width: number; height: number }, dt: number): void {
    const night = nightLevel(this.seconds);
    const g = this.screenLayer;
    g.clear();
    if (night > 0.01)
      g.rect(0, 0, screen.width, screen.height).fill({
        color: 0x050b1a,
        alpha: night * NIGHT_MAX_ALPHA,
      });
    if (this.heat) g.rect(0, 0, screen.width, screen.height).fill({ color: 0xff8a3d, alpha: 0.08 });
    if (this.storm) {
      g.rect(0, 0, screen.width, screen.height).fill({ color: 0x1a2433, alpha: 0.18 });
      this.updateRain(screen, dt);
      for (const d of this.drops) {
        g.moveTo(d.x, d.y).lineTo(d.x - 3, d.y + 12);
      }
      g.stroke({ width: 1, color: 0x9fc6ff, alpha: 0.55 });
    } else if (this.drops.length > 0) {
      this.drops = [];
    }

    // Lampu gedung menyala saat gelap (digambar ulang hanya bila tingkat malam berubah).
    const lit = night > 0.45 ? Math.round(night * 10) : 0;
    if (lit !== this.lastNight) {
      this.lastNight = lit;
      const l = this.lightsLayer;
      l.clear();
      if (lit > 0) {
        for (const p of this.lights)
          l.circle(p.x, p.y + 4, 3).fill({ color: 0xffe08a, alpha: lit / 10 });
      }
    }
  }

  private updateRain(screen: { width: number; height: number }, dt: number): void {
    while (this.drops.length < RAIN_DROPS) {
      this.drops.push({
        x: Math.random() * (screen.width + 40),
        y: Math.random() * screen.height,
        speed: 500 + Math.random() * 300,
      });
    }
    for (const d of this.drops) {
      d.y += d.speed * dt;
      d.x -= d.speed * dt * 0.25;
      if (d.y > screen.height) {
        d.y = -12;
        d.x = Math.random() * (screen.width + 40);
      }
    }
  }

  destroy(): void {
    for (const t of Object.values(this.textures)) t.destroy(true);
  }
}
