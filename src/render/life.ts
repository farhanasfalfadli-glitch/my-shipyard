import { Container, Graphics, Sprite } from 'pixi.js';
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
  RAIN_DROPS,
  VEHICLE_SPEED,
  WORKER_SPEED,
  type LifeTargets,
} from './lifeModel';
import { CRANE_TOWER_Z, type ActorModel } from './models';
import { ART_SCALE, JIB_FRAMES, type BakedSprite, type SpriteBank } from './sprites';

/**
 * "Hidup di peta" (brief §3.1): pekerja & kendaraan bergerak di jaringan jalan, jib crane
 * berputar, siklus siang-malam, dan cuaca. Murni visual: hanya MEMBACA state; acak memakai
 * Math.random karena tidak memengaruhi simulasi.
 */

interface Actor {
  kind: ActorModel;
  sprite: Sprite;
  from: number;
  to: number;
  prev: number;
  t: number;
  speed: number;
  key: string;
}

interface Crane {
  kind: 'crane50' | 'crane200';
  sprite: Sprite;
  phase: number;
  frame: number;
}

interface Drop {
  x: number;
  y: number;
  speed: number;
}

/** Tempelkan sprite panggangan: titik lokal (0,0,0) jatuh tepat di posisi sprite. */
export function applyBaked(sprite: Sprite, baked: BakedSprite, flip = false): void {
  sprite.texture = baked.texture;
  sprite.anchor.set(baked.originX / baked.texture.width, baked.originY / baked.texture.height);
  sprite.scale.set(flip ? -ART_SCALE : ART_SCALE, ART_SCALE);
}

export class YardLife {
  readonly actorsLayer = new Container();
  readonly cranesLayer = new Container();
  /** Lapisan layar (tidak ikut zoom): tint panas dan hujan. */
  readonly screenLayer = new Graphics();

  private actors: Actor[] = [];
  private map: YardMap | null = null;
  private roads: number[] = [];
  private roadSet = new Set<number>();
  private roadKey = '';
  private targets: LifeTargets = { workers: 0, vehicles: 0 };
  private cranes: Crane[] = [];
  private craneKey = '';
  private storm = false;
  private heat = false;
  private drops: Drop[] = [];
  private seconds = DAY_NIGHT_SECONDS * 0.25;

  constructor(private readonly bank: SpriteBank) {}

  get movingCount(): number {
    return this.actors.length;
  }

  /** Tingkat malam saat ini 0..1. */
  get night(): number {
    return nightLevel(this.seconds);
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
    this.syncCranes(game, locationId);
  }

  private syncCranes(game: GameState, locationId: LocationId): void {
    const list = game.facilities.filter(
      (f) =>
        f.locationId === locationId &&
        (f.kind === 'crane50' || f.kind === 'crane200') &&
        f.constructionDaysLeft === 0 &&
        isOperational(game, f),
    );
    const key = list.map((f) => `${f.id}@${String(f.x)},${String(f.y)}`).join('|');
    if (key === this.craneKey) return;
    this.craneKey = key;
    for (const c of this.cranes) c.sprite.destroy();
    this.cranes = [];
    for (const f of list) {
      if (f.kind !== 'crane50' && f.kind !== 'crane200') continue;
      const r = footprint(f);
      const top = gridToScreen(r.x + r.w / 2, r.y + r.h / 2);
      const sprite = new Sprite();
      sprite.position.set(top.x, top.y - CRANE_TOWER_Z[f.kind] * ART_SCALE);
      this.cranesLayer.addChild(sprite);
      this.cranes.push({ kind: f.kind, sprite, phase: (f.x * 7 + f.y * 13) % 10, frame: -1 });
    }
  }

  /** Satu frame animasi; `dt` dalam detik nyata, `screen` = ukuran kanvas. */
  update(dt: number, screen: { width: number; height: number }): void {
    this.seconds += dt;
    this.reconcileActors();
    for (const a of this.actors) this.step(a, dt);
    this.updateCranes();
    this.drawSky(screen, dt);
  }

  // ---------------------------------------------------------------- aktor

  private reconcileActors(): void {
    const want = this.roads.length === 0 ? { workers: 0, vehicles: 0 } : this.targets;
    const isWorker = (a: Actor) => a.kind === 'worker' || a.kind === 'workerB';
    let workers = this.actors.filter(isWorker).length;
    let vehicles = this.actors.length - workers;
    while (workers < want.workers) {
      this.spawn(Math.random() < 0.6 ? 'worker' : 'workerB');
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
        const w = isWorker(a);
        if (w && dropWorkers > 0) {
          dropWorkers--;
          a.sprite.destroy();
          return false;
        }
        if (!w && dropVehicles > 0) {
          dropVehicles--;
          a.sprite.destroy();
          return false;
        }
        return true;
      });
    }
  }

  private spawn(kind: ActorModel): void {
    const sprite = new Sprite();
    this.actorsLayer.addChild(sprite);
    const walker = kind === 'worker' || kind === 'workerB';
    const actor: Actor = {
      kind,
      sprite,
      from: 0,
      to: 0,
      prev: -1,
      t: 0,
      speed: walker ? WORKER_SPEED * (0.7 + Math.random() * 0.6) : VEHICLE_SPEED,
      key: '',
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
    const walker = a.kind === 'worker' || a.kind === 'workerB';
    // Pekerja di trotoar, kendaraan di lajur kiri sesuai arah.
    const lane = walker ? 0.34 : 0.18;
    const dx = Math.sign(tx - fx);
    const dy = Math.sign(ty - fy);
    const ox = walker ? lane : dy * lane;
    const oy = walker ? -lane : -dx * lane;
    const p = gridToScreen(fx + (tx - fx) * a.t + ox, fy + (ty - fy) * a.t + oy);
    a.sprite.position.set(p.x, p.y);
    // Menuju +x/+y = menghadap kamera; -x/-y = membelakangi. +y dan -y = cermin.
    const back = dx < 0 || dy < 0;
    const flip = dy !== 0;
    const frame = walker ? Math.floor(this.seconds * 4 + a.from) % 2 : 0;
    const key = `${back ? 'b' : 'f'}${flip ? 'm' : ''}${String(frame)}`;
    if (key !== a.key) {
      a.key = key;
      applyBaked(a.sprite, this.bank.actor(a.kind, back, frame), flip);
    }
  }

  // ---------------------------------------------------------------- crane & langit

  private updateCranes(): void {
    for (const c of this.cranes) {
      // Jib berputar pelan bolak-balik.
      const angle = Math.PI * 0.75 + Math.sin(this.seconds * 0.22 + c.phase) * 1.6;
      const frame = Math.round((angle / (Math.PI * 2)) * JIB_FRAMES);
      if (frame !== c.frame) {
        c.frame = frame;
        applyBaked(c.sprite, this.bank.jib(c.kind, frame));
      }
    }
  }

  private drawSky(screen: { width: number; height: number }, dt: number): void {
    const g = this.screenLayer;
    g.clear();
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
    this.actors = [];
    this.cranes = [];
  }
}
