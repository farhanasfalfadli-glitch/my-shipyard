import type { FacilityKind } from '../engine';
import { hash2, MASK, Raster, SKIP, type Paint, type Shader, type V2 } from './raster';

/**
 * Model 3D sederhana untuk setiap gedung, kapal, crane, dan kendaraan, digambar dengan
 * `Raster` di koordinat lokal (petak 0..w × 0..h, Z dalam piksel art). Art orisinal.
 */

export const PALETTE = {
  concrete: 0xadb3b9,
  concreteDark: 0xa1a8af,
  joint: 0x8d949b,
  asphalt: 0x50555e,
  grass: 0x5fa63c,
  grassDark: 0x539634,
  steel: 0x3a3f48,
  yellow: 0xf2b705,
  safety: 0xff8a1f,
  glassDay: 0x3d6290,
  glassShine: 0x9cc3ee,
  windowLit: 0xffd772,
  doorLit: 0xffe6a0,
  hullRed: 0xa63a2c,
  hullBlue: 0x3d5a80,
  primer: 0x8f6a5c,
  white: 0xe9eef3,
  wood: 0x8a5a35,
} as const;

const TREE = [0x2b6328, 0x3c8732, 0x56a745, 0x7ec95b] as const;

/** Tinggi menara crane (piksel art) — jib dipasang di puncaknya. */
export const CRANE_TOWER_Z: Record<'crane50' | 'crane200', number> = { crane50: 78, crane200: 102 };
export const CRANE_REACH: Record<'crane50' | 'crane200', number> = { crane50: 3.4, crane200: 4.8 };

const fract = (v: number) => v - Math.floor(v);

// ---------------------------------------------------------------- shader umum

function concrete(): Shader {
  return (X, Y, _Z, px, py) => {
    if (fract(X) < 0.04 || fract(Y) < 0.04) return PALETTE.joint;
    const h = hash2(px, py);
    return h < 0.15 ? PALETTE.concreteDark : h > 0.92 ? 0xb8bec3 : PALETTE.concrete;
  };
}

function grass(): Shader {
  return (_X, _Y, _Z, px, py) => {
    const h = hash2(px, py);
    if (h > 0.992) return h > 0.996 ? 0xf4e04d : 0xe8637a;
    return h < 0.18 ? PALETTE.grassDark : h > 0.86 ? 0x6db748 : PALETTE.grass;
  };
}

/** Dinding seng bergelombang dengan pintu gulung. */
function corrugated(
  r: Raster,
  b: { x: number; y: number; w: number; h: number },
  wall: number,
  doors: { onY: number[]; onX: number[]; width: number; height: number; glow?: number },
): Shader {
  const dark = darken(wall, 0.9);
  return (X, Y, Z) => {
    const onX = Math.abs(X - (b.x + b.w)) < 0.01;
    const u = onX ? Y - b.y : X - b.x;
    for (const c of onX ? doors.onX : doors.onY) {
      if (Math.abs(u - c) < doors.width / 2 && Z < doors.height) {
        if (doors.glow !== undefined) r.glow = doors.glow;
        return Math.floor(Z) % 2 ? 0x6d7a8c : 0x7f8b9c;
      }
      if (Math.abs(u - c) < doors.width / 2 + 0.05 && Z < doors.height + 1) return PALETTE.steel;
    }
    if (Z < 2) return darken(wall, 0.75);
    return Math.floor(u * 14) % 2 ? wall : dark;
  };
}

interface FacadeOptions {
  wall: number;
  glass?: number;
  floors: number;
  floorH: number;
  base: number;
  cols: number;
  door?: boolean;
  litChance?: number;
  band?: number;
  curtain?: boolean;
  cross?: number;
  seed?: number;
}

/** Fasad gedung bertingkat: jendela per lantai yang menyala acak di malam hari. */
function facade(
  r: Raster,
  b: { x: number; y: number; w: number; h: number },
  o: FacadeOptions,
): Shader {
  const glass = o.glass ?? PALETTE.glassDay;
  const lit = o.litChance ?? 0.55;
  const seed = o.seed ?? 0;
  return (X, Y, Z) => {
    const onX = Math.abs(X - (b.x + b.w)) < 0.01;
    const u = onX ? Y - b.y : X - b.x;
    const len = onX ? b.h : b.w;
    if (o.door && !onX && Math.abs(u - len / 2) < 0.22 && Z < o.base + 5.5) {
      r.glow = PALETTE.doorLit;
      return Z > o.base + 4.5 ? PALETTE.steel : 0x35577f;
    }
    if (o.cross !== undefined && !onX) {
      const cz = o.base + o.floors * o.floorH - 4;
      const du = Math.abs(u - len / 2);
      const dz = Math.abs(Z - cz);
      if ((du < 0.07 && dz < 2.6) || (du < 0.2 && dz < 0.9)) {
        r.glow = o.cross;
        return o.cross;
      }
    }
    const zz = Z - o.base;
    const row = Math.floor(zz / o.floorH);
    const fz = zz - row * o.floorH;
    if (row >= 0 && row < o.floors) {
      const fu = fract(u * o.cols);
      const isGlass = o.curtain ? fz > 1 : fz > 1.5 && fz < o.floorH - 1.5 && fu > 0.2 && fu < 0.8;
      if (isGlass && u > 0.06 && u < len - 0.06) {
        if (o.curtain && fract(u * o.cols * 2) < 0.08) return darken(o.wall, 0.7);
        if (hash2(Math.floor(u * o.cols) + (onX ? 97 : 0) + seed, row + seed * 3) < lit)
          r.glow = PALETTE.windowLit;
        return fz > o.floorH - 2.5 && !o.curtain ? PALETTE.glassShine : glass;
      }
      if (o.band !== undefined && fz < 1) return o.band;
    }
    return o.wall;
  };
}

function darken(c: number, k: number): number {
  const r = Math.round(((c >> 16) & 255) * k);
  const g = Math.round(((c >> 8) & 255) * k);
  const b = Math.round((c & 255) * k);
  return (r << 16) | (g << 8) | b;
}

/** Jaring pagar/rangka: piksel berlubang. */
function mesh(color: number, density = 3): Shader {
  return (_X, _Y, _Z, px, py) =>
    (px + py) % density === 0 || (px - py) % density === 0 ? color : SKIP;
}

function lattice(color: number): Shader {
  return (_X, _Y, Z, px) => {
    const zz = Math.floor(Z);
    if (zz % 6 === 0 || zz % 6 === 1) return color;
    if ((px + zz) % 6 === 0 || (px - zz + 600) % 6 === 0) return color;
    return SKIP;
  };
}

// ---------------------------------------------------------------- dasar

function pad(r: Raster, w: number, h: number, top: Paint = concrete()): void {
  r.obj();
  r.box(0.03, 0.03, w - 0.06, h - 0.06, 0, 1, top, {
    right: PALETTE.joint,
    left: PALETTE.joint,
    cast: false,
  });
}

function parapet(
  r: Raster,
  x: number,
  y: number,
  w: number,
  h: number,
  z: number,
  color: number,
): void {
  r.box(x, y, w, 0.08, z, z + 2, color, { cast: false });
  r.box(x, y + h - 0.08, w, 0.08, z, z + 2, color, { cast: false });
  r.box(x, y, 0.08, h, z, z + 2, color, { cast: false });
  r.box(x + w - 0.08, y, 0.08, h, z, z + 2, color, { cast: false });
}

function acUnit(r: Raster, x: number, y: number, z: number): void {
  r.obj();
  r.box(x, y, 0.5, 0.4, z, z + 4, 0x9aa5b1, {
    top: (X, Y) => (Math.hypot(X - x - 0.25, (Y - y - 0.2) * 1.2) < 0.15 ? 0x3a3f48 : 0xb4bcc5),
  });
}

export function tree(r: Raster, x: number, y: number, big = true): void {
  r.obj();
  r.box(x - 0.05, y - 0.05, 0.1, 0.1, 1, big ? 8 : 6, 0x6b4423);
  r.sphere(x, y, big ? 15 : 11, big ? 7 : 5, TREE);
}

// ---------------------------------------------------------------- gedung

interface OfficeStyle {
  floors: number;
  wall: number;
  roof?: number;
  accent: number;
  curtain?: boolean;
  cross?: number;
  glass?: number;
  band?: number;
  sign?: boolean;
}

function office(r: Raster, w: number, h: number, s: OfficeStyle, seed: number): void {
  pad(r, w, h);
  const b = { x: 0.15, y: 0.15, w: w - 0.3, h: h - 0.3 };
  const floorH = 7;
  const top = 3 + s.floors * floorH + 2;
  r.obj();
  const wallShader = facade(r, b, {
    wall: s.wall,
    floors: s.floors,
    floorH,
    base: 3,
    cols: 3,
    door: true,
    ...(s.glass !== undefined ? { glass: s.glass } : {}),
    ...(s.band !== undefined ? { band: s.band } : {}),
    ...(s.curtain ? { curtain: true } : {}),
    ...(s.cross !== undefined ? { cross: s.cross } : {}),
    seed,
  });
  r.box(b.x, b.y, b.w, b.h, 1, top, wallShader, { top: s.roof ?? 0xa8a49a });
  // Kanopi pintu masuk.
  r.obj();
  r.box(b.x + b.w / 2 - 0.35, b.y + b.h, 0.7, 0.28, 7, 8, darken(s.wall, 0.85));
  parapet(r, b.x, b.y, b.w, b.h, top, darken(s.wall, 0.9));
  if (b.w > 1.2 && b.h > 1.2) acUnit(r, b.x + 0.25, b.y + 0.25, top);
  if (s.sign !== false && b.w > 1.4) {
    r.obj();
    const sx = b.x + 0.2;
    const sw = Math.min(1.8, b.w - 0.4);
    r.box(sx, b.y + b.h - 0.22, sw, 0.12, top + 1, top + 7, s.accent, {
      left: (X, _Y, Z) => {
        if (
          Z > top + 2.5 &&
          Z < top + 5.5 &&
          fract((X - sx) * 9) < 0.65 &&
          X > sx + 0.12 &&
          X < sx + sw - 0.12
        ) {
          r.glow = 0xffffff;
          return 0xf2f2f2;
        }
        return s.accent;
      },
    });
  }
  if (s.cross !== undefined) {
    // Tanda palang di atap (klinik, pos K3).
    r.obj();
    const cx = b.x + b.w / 2;
    const cy = b.y + b.h / 2;
    r.face(
      [
        [cx - 0.08, cy - 0.3, top + 0.2],
        [cx + 0.08, cy - 0.3, top + 0.2],
        [cx + 0.08, cy + 0.3, top + 0.2],
        [cx - 0.08, cy + 0.3, top + 0.2],
      ],
      s.cross,
    );
    r.face(
      [
        [cx - 0.3, cy - 0.08, top + 0.2],
        [cx + 0.3, cy - 0.08, top + 0.2],
        [cx + 0.3, cy + 0.08, top + 0.2],
        [cx - 0.3, cy + 0.08, top + 0.2],
      ],
      s.cross,
    );
  }
}

interface ShedStyle {
  wall: number;
  roof: number;
  height: number;
  doorGlow?: number;
  stacks?: number;
  vents?: boolean;
  skylight?: boolean;
}

/** Bengkel/gudang berangka baja beratap pelana sepanjang sisi panjangnya. */
function shed(r: Raster, w: number, h: number, s: ShedStyle): void {
  pad(r, w, h);
  const b = { x: 0.12, y: 0.12, w: w - 0.24, h: h - 0.24 };
  const H = s.height;
  const alongX = b.w >= b.h;
  const span = alongX ? b.h : b.w;
  const R = Math.max(5, span * 3.2);
  const doorsLong: number[] = [];
  const longLen = alongX ? b.w : b.h;
  const nDoors = Math.max(1, Math.floor(longLen / 1.8));
  for (let i = 0; i < nDoors; i++) doorsLong.push(((i + 0.5) * longLen) / nDoors);
  const doorEnd = [span / 2];
  r.obj();
  const wall = corrugated(r, b, s.wall, {
    onY: alongX ? doorsLong : doorEnd,
    onX: alongX ? doorEnd : doorsLong,
    width: 0.7,
    height: Math.min(H - 4, 14),
    ...(s.doorGlow !== undefined ? { glow: s.doorGlow } : {}),
  });
  r.box(b.x, b.y, b.w, b.h, 1, H, wall, { cast: false });
  const ov = 0.06;
  const roof: Shader = (X, Y, _Z, px, py) => {
    const along = alongX ? X : Y;
    if (s.skylight && fract(along * 1.2) < 0.18) return hash2(px, py) > 0.5 ? 0x9fc6e6 : 0x86b2d6;
    return fract(along * 7) < 0.22 ? darken(s.roof, 0.82) : s.roof;
  };
  if (alongX) {
    const my = b.y + b.h / 2;
    r.face(
      [
        [b.x - ov, b.y - ov, H],
        [b.x + b.w + ov, b.y - ov, H],
        [b.x + b.w + ov, my, H + R],
        [b.x - ov, my, H + R],
      ],
      roof,
    );
    r.face(
      [
        [b.x + b.w, b.y, H],
        [b.x + b.w, b.y + b.h, H],
        [b.x + b.w, my, H + R],
      ],
      darken(s.wall, 0.92),
    );
    r.face(
      [
        [b.x - ov, my, H + R],
        [b.x + b.w + ov, my, H + R],
        [b.x + b.w + ov, b.y + b.h + ov, H],
        [b.x - ov, b.y + b.h + ov, H],
      ],
      roof,
    );
  } else {
    const mx = b.x + b.w / 2;
    r.face(
      [
        [b.x - ov, b.y - ov, H],
        [mx, b.y - ov, H + R],
        [mx, b.y + b.h + ov, H + R],
        [b.x - ov, b.y + b.h + ov, H],
      ],
      roof,
    );
    r.face(
      [
        [b.x, b.y + b.h, H],
        [b.x + b.w, b.y + b.h, H],
        [mx, b.y + b.h, H + R],
      ],
      darken(s.wall, 0.96),
    );
    r.face(
      [
        [mx, b.y - ov, H + R],
        [b.x + b.w + ov, b.y - ov, H],
        [b.x + b.w + ov, b.y + b.h + ov, H],
        [mx, b.y + b.h + ov, H + R],
      ],
      roof,
    );
  }
  r.caster(b.x, b.y, b.x + b.w, b.y + b.h, 1, H + R * 0.6);
  if (s.vents) {
    r.obj();
    const n = Math.max(1, Math.floor(longLen / 1.5));
    for (let i = 0; i < n; i++) {
      const t = ((i + 0.5) * longLen) / n;
      const cx = alongX ? b.x + t : b.x + b.w / 2;
      const cy = alongX ? b.y + b.h / 2 : b.y + t;
      r.cylinder(cx, cy, 0.12, H + R - 1, H + R + 3, 0x9aa5b1, 0x5c6168, 8);
    }
  }
  for (let i = 0; i < (s.stacks ?? 0); i++) {
    r.obj();
    const cx = b.x + 0.35 + i * 0.5;
    const cy = b.y + 0.35;
    r.cylinder(cx, cy, 0.13, H, H + R + 12, 0x8a929c, 0x2a2e36, 8);
  }
}

function substation(r: Raster, w: number, h: number): void {
  pad(r, w, h, (_X, _Y, _Z, px, py) => (hash2(px, py) > 0.6 ? 0x8e949a : 0xa3a8ad));
  r.obj();
  for (const [x, y] of [
    [0.35, 0.3],
    [1.05, 0.3],
  ] as const) {
    r.box(x, y, 0.55, 0.7, 1, 11, 0x7f8d86, {
      left: (X) => (fract(X * 14) < 0.5 ? 0x6f7d76 : 0x8a988f),
      right: (_X, Y) => (fract(Y * 14) < 0.5 ? 0x6f7d76 : 0x8a988f),
    });
    for (let i = 0; i < 3; i++)
      r.cylinder(x + 0.12 + i * 0.16, y + 0.35, 0.04, 11, 16, 0xb5651d, 0xc9c9c9, 6);
  }
  r.obj();
  r.box(0.3, 1.25, 1.4, 0.06, 1, 4, PALETTE.yellow, { cast: false });
  r.obj();
  const fence = mesh(0x9aa5b1);
  r.box(0.05, 0.05, w - 0.1, 0.03, 1, 9, fence, { cast: false });
  r.box(0.05, 0.05, 0.03, h - 0.1, 1, 9, fence, { cast: false });
  r.box(0.05, h - 0.08, w - 0.1, 0.03, 1, 9, fence, { cast: false });
  r.box(w - 0.08, 0.05, 0.03, h - 0.1, 1, 9, fence, { cast: false });
}

function compressor(r: Raster, w: number, h: number): void {
  pad(r, w, h);
  r.obj();
  r.box(0.2, 0.9, 1.0, 0.85, 1, 10, 0x4f8fd6, { top: 0x7aa9df });
  r.obj();
  r.cylinder(1.4, 0.55, 0.32, 1, 20, 0xe6ebf1, 0xc8d0d9);
  r.obj();
  r.cylinder(0.65, 0.45, 0.28, 1, 17, 0xe6ebf1, 0xc8d0d9);
  r.obj();
  r.box(0.9, 0.45, 0.55, 0.06, 12, 13, 0x5c6168, { cast: false });
  r.box(1.25, 0.55, 0.06, 0.7, 8, 9, 0x5c6168, { cast: false });
}

function canteen(r: Raster, w: number, h: number, seed: number): void {
  pad(r, w, h);
  const b = { x: 0.15, y: 0.15, w: w - 0.3, h: h * 0.55 };
  r.obj();
  r.box(
    b.x,
    b.y,
    b.w,
    b.h,
    1,
    13,
    facade(r, b, { wall: 0xffd6a0, floors: 1, floorH: 9, base: 2, cols: 2.5, door: true, seed }),
    {
      top: 0xc06a3c,
    },
  );
  // Tenda bergaris.
  r.obj();
  const stripe: Shader = (X) => (fract(X * 4) < 0.5 ? 0xff7a1a : 0xfff4e6);
  r.face(
    [
      [b.x, b.y + b.h, 11],
      [b.x + b.w, b.y + b.h, 11],
      [b.x + b.w, b.y + b.h + 0.4, 7],
      [b.x, b.y + b.h + 0.4, 7],
    ],
    stripe,
  );
  r.caster(b.x, b.y + b.h, b.x + b.w, b.y + b.h + 0.4, 7, 11);
  for (let i = 0; i < 2; i++) {
    r.obj();
    const cx = 0.6 + i * 1.6;
    const cy = h - 0.45;
    r.box(cx - 0.15, cy - 0.15, 0.3, 0.3, 1, 4, PALETTE.wood);
    r.box(cx - 0.02, cy - 0.02, 0.04, 0.04, 4, 9, 0xdddddd);
    r.pyramid(cx, cy, 0.3, 8, 11, i % 2 ? 0x2e9e5b : 0xd94b4b);
  }
}

function serverRoom(r: Raster, w: number, h: number): void {
  pad(r, w, h);
  const b = { x: 0.2, y: 0.2, w: w - 0.4, h: h - 0.4 };
  r.obj();
  r.box(
    b.x,
    b.y,
    b.w,
    b.h,
    1,
    14,
    (X, Y, Z) => {
      const onX = Math.abs(X - (b.x + b.w)) < 0.01;
      const u = onX ? Y - b.y : X - b.x;
      if (Z > 8 && Z < 9.5 && fract(u * 6) < 0.5) {
        r.glow = 0x5cff9c;
        return 0x2f8f5a;
      }
      if (!onX && Math.abs(u - b.w / 2) < 0.2 && Z < 7) return PALETTE.steel;
      return 0x3b4f6b;
    },
    { top: 0x55667d },
  );
  acUnit(r, b.x + 0.15, b.y + 0.15, 14);
  acUnit(r, b.x + 0.85, b.y + 0.15, 14);
}

function park(r: Raster, w: number, h: number): void {
  pad(r, w, h, (X, Y, Z, px, py) => {
    const path = Math.abs(Y - h / 2 - Math.sin(X * 2.2) * 0.25) < 0.16;
    return path ? (hash2(px, py) > 0.5 ? 0xd8c27f : 0xcbb373) : grass()(X, Y, Z, px, py);
  });
  tree(r, 0.5, 0.5, true);
  tree(r, w - 0.5, h - 0.45, true);
  tree(r, 0.55, h - 0.4, false);
  r.obj();
  r.box(w - 0.9, 0.35, 0.5, 0.15, 1, 3.5, PALETTE.wood);
}

function fenceTile(r: Raster): void {
  r.obj();
  const net = mesh(0xa8b2bf);
  for (const [x, y] of [
    [0, 0],
    [0.94, 0],
    [0, 0.94],
    [0.94, 0.94],
  ] as const)
    r.box(x, y, 0.06, 0.06, 0, 12, 0x6c7480, { cast: false });
  r.box(0.03, 0.02, 0.94, 0.02, 0, 11, net, { cast: false });
  r.box(0.02, 0.03, 0.02, 0.94, 0, 11, net, { cast: false });
  r.box(0.03, 0.96, 0.94, 0.02, 0, 11, net, { cast: false });
  r.box(0.96, 0.03, 0.02, 0.94, 0, 11, net, { cast: false });
}

function flagpole(r: Raster): void {
  pad(r, 1, 1);
  r.obj();
  r.box(0.35, 0.35, 0.3, 0.3, 1, 3, 0xc8d0d9);
  r.box(0.47, 0.47, 0.06, 0.06, 3, 40, 0xd9e2ee);
  r.obj();
  r.box(0.53, 0.48, 0.7, 0.04, 30, 39, 0xff7a1a, {
    left: (_X, _Y, Z) => (Z < 33 ? 0xfff4e6 : 0xff7a1a),
    right: 0xd9621a,
  });
}

function signboard(r: Raster, w: number, h: number): void {
  const alongX = w >= h;
  r.obj();
  const len = (alongX ? w : h) - 0.3;
  const post = (t: number): void => {
    if (alongX) r.box(0.15 + t, h / 2 - 0.04, 0.08, 0.08, 0, 10, PALETTE.steel);
    else r.box(w / 2 - 0.04, 0.15 + t, 0.08, 0.08, 0, 10, PALETTE.steel);
  };
  post(0.15);
  post(len - 0.25);
  r.obj();
  const face: Shader = (X, Y, Z) => {
    const u = alongX ? X : Y;
    if (Z > 13 && Z < 17 && fract(u * 6) < 0.7 && u > 0.35 && u < len - 0.05) {
      r.glow = 0xffffff;
      return 0xf2f2f2;
    }
    return Z < 12 ? 0xff7a1a : 0x1f6fb2;
  };
  if (alongX)
    r.box(0.15, h / 2 - 0.07, len, 0.14, 9, 20, 0x1f6fb2, { left: face, right: 0x185a92 });
  else r.box(w / 2 - 0.07, 0.15, 0.14, len, 9, 20, 0x1f6fb2, { right: face, left: 0x185a92 });
}

function anchorStatue(r: Raster, w: number, h: number): void {
  pad(r, w, h, (_X, _Y, _Z, px, py) => (hash2(px, py) > 0.5 ? 0xc9c2b2 : 0xbdb6a6));
  const cx = w / 2;
  const cy = h / 2;
  r.obj();
  r.box(cx - 0.45, cy - 0.45, 0.9, 0.9, 1, 6, 0x8e8a80, { top: 0xa29d92 });
  r.obj();
  const iron = 0x3c4450;
  r.box(cx - 0.06, cy - 0.06, 0.12, 0.12, 6, 26, iron);
  r.box(cx - 0.4, cy - 0.05, 0.8, 0.1, 22, 24, iron);
  r.box(cx - 0.45, cy - 0.06, 0.9, 0.12, 7, 9, iron);
  r.box(cx - 0.48, cy - 0.06, 0.1, 0.12, 9, 13, iron);
  r.box(cx + 0.38, cy - 0.06, 0.1, 0.12, 9, 13, iron);
  r.sphere(cx, cy, 28, 2, [0x2a3038, 0x3c4450, 0x566070, 0x6f7a8a]);
}

function fountain(r: Raster, w: number, h: number, t = 0): void {
  pad(r, w, h, (_X, _Y, _Z, px, py) => (hash2(px, py) > 0.5 ? 0xd2cbbb : 0xc6bfae));
  const cx = w / 2;
  const cy = h / 2;
  const oct: V2[] = [];
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + Math.PI / 8;
    oct.push([cx + Math.cos(a) * 0.85, cy + Math.sin(a) * 0.85]);
  }
  r.obj();
  r.prism(oct, 1, 4, 0xc8d3e0, (X, Y) => {
    const d = Math.hypot(X - cx, Y - cy);
    if (d > 0.72) return 0xd9e2ee;
    return Math.sin(d * 30 - t * 4) > 0.4 ? 0x7dbdf0 : 0x3f8ad0;
  });
  r.obj();
  r.cylinder(cx, cy, 0.12, 4, 11, 0xc8d3e0, 0xd9e2ee, 8);
  r.cylinder(cx, cy, 0.32, 11, 12, 0xc8d3e0, 0x6fb0ea, 10);
  r.obj();
  r.sphere(cx, cy, 15, 3, [0x7fb7e6, 0xa7d0f2, 0xd2e8fa, 0xffffff]);
}

// ---------------------------------------------------------------- produksi

function slipway(r: Raster, w: number, h: number): void {
  const alongX = w >= h;
  const L = alongX ? w : h;
  const B = alongX ? h : w;
  const P = (u: number, v: number): [number, number] => (alongX ? [u, v] : [v, u]);
  r.obj();
  const top: Shader = (X, Y, _Z, px, py) => {
    const v = alongX ? Y : X;
    if (Math.abs(v - B * 0.32) < 0.05 || Math.abs(v - B * 0.68) < 0.05) return 0x5c6168;
    if (v < 0.1 || v > B - 0.1) return PALETTE.yellow;
    return hash2(px, py) < 0.2 ? 0x9ea4ab : 0xaeb4ba;
  };
  r.box(0.02, 0.02, w - 0.04, h - 0.04, 0, 2, top, {
    right: 0x8d949b,
    left: 0x8d949b,
    cast: false,
  });
  // Rumah winch di ujung darat.
  r.obj();
  const [wx, wy] = P(0.2, B / 2 - 0.5);
  r.box(wx, wy, alongX ? 0.8 : 1, alongX ? 1 : 0.8, 2, 11, 0x9aa5b1, { top: 0x55667d });
  // Bolder di tepi.
  r.obj();
  for (let u = 1.5; u < L - 0.5; u += 2.5) {
    for (const v of [0.15, B - 0.25]) {
      const [x, y] = P(u, v);
      r.cylinder(x + 0.05, y + 0.05, 0.07, 2, 5, 0x2a2e36, 0x3a3f48, 6);
    }
  }
}

function drydock(r: Raster, w: number, h: number): void {
  const t = 0.5;
  const floor = -16;
  // Tanah di depan dok hanya menulis kedalaman agar lantai dok tidak "tembus" ke depan.
  r.obj();
  r.face(
    [
      [0, h, 0],
      [w + 2, h, 0],
      [w + 2, h + 3, 0],
      [0, h + 3, 0],
    ],
    MASK,
  );
  r.face(
    [
      [w, 0, 0],
      [w + 3, 0, 0],
      [w + 3, h, 0],
      [w, h, 0],
    ],
    MASK,
  );
  r.caster(-3, -3, w, t, floor, 0);
  r.caster(-3, -3, t, h, floor, 0);
  r.obj();
  const floorShader: Shader = (X, Y, _Z, px, py) => {
    if (fract(X) < 0.05 || fract(Y) < 0.05) return 0x7f868e;
    return hash2(px, py) < 0.2 ? 0x8f969e : 0x99a0a7;
  };
  r.face(
    [
      [t, t, floor],
      [w - 0.3, t, floor],
      [w - 0.3, h - t, floor],
      [t, h - t, floor],
    ],
    floorShader,
  );
  const wall: Shader = (_X, _Y, Z) =>
    Z > -2 ? PALETTE.yellow : Math.floor(Z / 4) % 2 ? 0x8a9198 : 0x80878e;
  r.face(
    [
      [t, t, floor],
      [t, h - t, floor],
      [t, h - t, 0],
      [t, t, 0],
    ],
    wall,
  );
  r.face(
    [
      [t, t, floor],
      [w - 0.3, t, floor],
      [w - 0.3, t, 0],
      [t, t, 0],
    ],
    wall,
  );
  // Bibir dok.
  r.obj();
  const rim = concrete();
  r.box(0, 0, w, t, 0, 1.5, rim, { cast: false });
  r.box(0, t, t, h - 2 * t, 0, 1.5, rim, { cast: false });
  r.box(0, h - t, w, t, 0, 1.5, rim, { cast: false });
  // Pintu air (caisson) di sisi laut.
  r.obj();
  r.box(w - 0.3, t, 0.3, h - 2 * t, floor, 2, 0x4b6584, { top: 0x6b829e });
  // Rumah pompa.
  r.obj();
  r.box(0.05, 0.05, 1.0, 0.4, 1.5, 10, 0xd9e2ee, { top: 0x8e99a6 });
  r.obj();
  for (let x = 1.6; x < w - 1; x += 2.2)
    r.cylinder(x, h - 0.25, 0.08, 1.5, 4.5, 0x2a2e36, 0x3a3f48, 6);
}

function craneBase(r: Raster, kind: 'crane50' | 'crane200', w: number, h: number): void {
  pad(r, w, h);
  const cx = w / 2;
  const cy = h / 2;
  const s = kind === 'crane50' ? 0.32 : 0.45;
  const top = CRANE_TOWER_Z[kind];
  r.obj();
  r.box(cx - s - 0.2, cy - s - 0.2, (s + 0.2) * 2, (s + 0.2) * 2, 1, 5, 0x9aa1a8);
  r.obj();
  const lat = lattice(PALETTE.yellow);
  r.box(cx - s, cy - s, s * 2, s * 2, 5, top - 6, lat, { top: SKIP, cast: false });
  // Bayangan menara rangka: penghalang tipis.
  r.caster(cx - s * 0.3, cy - s * 0.3, cx + s * 0.3, cy + s * 0.3, 5, top);
  r.obj();
  r.box(cx - s - 0.05, cy - s - 0.05, (s + 0.05) * 2, (s + 0.05) * 2, top - 6, top, 0xe0a800);
  r.obj();
  r.box(cx + s - 0.05, cy - 0.25, 0.4, 0.5, top - 12, top - 4, 0xe6c200, {
    right: (_X, Y, Z) => {
      if (Z > top - 10 && Z < top - 6 && Math.abs(Y - cy) < 0.18) {
        r.glow = 0xffe08a;
        return 0x2b4a6a;
      }
      return 0xe6c200;
    },
  });
}

/**
 * Jib crane menara pada sudut `angle` (radian, 0 = sumbu +x), titik putar di (0,0,0).
 */
export function craneJib(
  r: Raster,
  kind: 'crane50' | 'crane200',
  angle: number,
  hook: number,
): void {
  const reach = CRANE_REACH[kind];
  const back = reach * 0.32;
  const half = kind === 'crane50' ? 0.14 : 0.2;
  const ca = Math.cos(angle);
  const sa = Math.sin(angle);
  const P = (u: number, v: number): V2 => [u * ca - v * sa, u * sa + v * ca];
  const rect = (u0: number, u1: number, v: number): V2[] => [
    P(u0, -v),
    P(u1, -v),
    P(u1, v),
    P(u0, v),
  ];
  r.obj();
  r.prism(rect(-back, reach, half), 0, 5, lattice(PALETTE.yellow), PALETTE.yellow);
  r.obj();
  r.prism(
    rect(-back, -back + 0.55, half + 0.1),
    -4,
    3,
    kind === 'crane200' ? 0xc0392b : 0x8a929c,
    0x9aa1a8,
  );
  r.obj();
  r.prism(rect(-0.25, 0.25, 0.08), 5, 18, PALETTE.yellow, PALETTE.yellow);
  // Kabel & blok kait di dekat ujung.
  const [hx, hy] = P(reach * 0.8, 0);
  r.obj();
  r.box(hx - 0.02, hy - 0.02, 0.04, 0.04, -hook, 0, 0x22252b, { cast: false });
  r.box(hx - 0.12, hy - 0.12, 0.24, 0.24, -hook - 5, -hook, 0xd94b4b);
  r.obj();
  const beacon: Shader = () => {
    r.glow = 0xff4a4a;
    return 0xff4a4a;
  };
  r.box(-0.03, -0.03, 0.06, 0.06, 18, 20, beacon, { cast: false });
}

/** Bangunan dalam konstruksi: fondasi, inti beton, perancah, dan jaring pengaman. */
function construction(r: Raster, w: number, h: number, targetZ: number): void {
  pad(r, w, h, (_X, _Y, _Z, px, py) => (hash2(px, py) > 0.55 ? 0xa48a6a : 0x96805f));
  const core = Math.max(4, targetZ * 0.4);
  r.obj();
  r.box(0.4, 0.4, w - 0.8, h - 0.8, 1, core, 0x9aa1a8, { top: 0x8a9096 });
  const scaffold = Math.max(8, targetZ * 0.6);
  r.obj();
  for (
    let x = 0.2;
    x <= w - 0.2 + 1e-6;
    x += Math.max(0.5, (w - 0.4) / Math.ceil((w - 0.4) / 0.6))
  ) {
    r.box(x - 0.03, h - 0.25, 0.06, 0.06, 1, scaffold, 0x8a929c, { cast: false });
  }
  for (
    let y = 0.2;
    y <= h - 0.2 + 1e-6;
    y += Math.max(0.5, (h - 0.4) / Math.ceil((h - 0.4) / 0.6))
  ) {
    r.box(w - 0.25, y - 0.03, 0.06, 0.06, 1, scaffold, 0x8a929c, { cast: false });
  }
  for (let z = 7; z < scaffold; z += 7) {
    r.box(0.2, h - 0.28, w - 0.4, 0.12, z, z + 1, PALETTE.wood, { cast: false });
    r.box(w - 0.28, 0.2, 0.12, h - 0.4, z, z + 1, PALETTE.wood, { cast: false });
  }
  r.obj();
  const net = mesh(PALETTE.safety, 4);
  r.box(0.2, h - 0.18, (w - 0.4) * 0.6, 0.02, 1, scaffold * 0.8, net, { cast: false });
  r.obj();
  r.box(0.15, 0.15, 0.5, 0.35, 1, 3, 0x6b4423);
  r.box(0.2, 0.6, 0.35, 0.35, 1, 5, 0x9aa5b1);
}

// ---------------------------------------------------------------- kapal

/** Tahap visual kapal 0..5 dari progres proyek 0..1. */
export function shipStage(progress: number): number {
  return Math.max(0, Math.min(5, Math.floor(progress * 6)));
}

/**
 * Kapal di landasan sepanjang `len` × lebar `beam` petak, haluan ke +x (atau +y bila !alongX).
 * Tahap: 0 blok dasar, 1 lambung bawah, 2 lambung penuh, 3 geladak + rangka anjungan,
 * 4 anjungan & cerobong, 5 cat lengkap + lampu.
 */
export function ship(
  r: Raster,
  len: number,
  beam: number,
  stage: number,
  alongX: boolean,
  base = 2,
  offset: V2 = [0, 0],
): void {
  const P = (u: number, v: number): V2 =>
    alongX ? [u + offset[0], v + offset[1]] : [v + offset[0], u + offset[1]];
  const hull = (inset: number, cut = 1): V2[] => {
    const u1 = len * cut;
    const bow = len * 0.14;
    return [
      P(inset, inset),
      P(u1 - bow, inset),
      P(u1 - inset * 2, beam / 2),
      P(u1 - bow, beam - inset),
      P(inset, beam - inset),
    ];
  };
  const box = (
    u: number,
    v: number,
    lu: number,
    lv: number,
    z0: number,
    z1: number,
    paint: Paint,
  ) => {
    const [x, y] = P(u, v);
    r.box(x, y, alongX ? lu : lv, alongX ? lv : lu, z0, z1, paint);
  };
  // Balok penyangga lunas.
  r.obj();
  for (let u = 0.6; u < len - 0.6; u += 0.7)
    box(u, beam / 2 - 0.18, 0.25, 0.36, base, base + 3, PALETTE.wood);
  const z = base + 3;
  const painted = stage >= 5;
  const lower = painted ? PALETTE.hullRed : PALETTE.primer;
  const upper = painted ? PALETTE.hullBlue : stage >= 4 ? 0x7d8794 : PALETTE.primer;
  const openTop: Shader = (X, Y) => {
    const u = alongX ? X : Y;
    return fract(u * 3) < 0.15 ? 0x6b5a50 : 0x4a3f3a;
  };
  r.obj();
  if (stage === 0) {
    const n = Math.max(2, Math.floor(len / 1.6));
    for (let i = 0; i < n; i++) {
      const u = 0.4 + (i * (len - 0.8)) / n;
      r.prism(
        [
          P(u, 0.3),
          P(u + (len - 0.8) / n - 0.15, 0.3),
          P(u + (len - 0.8) / n - 0.15, beam - 0.3),
          P(u, beam - 0.3),
        ],
        z,
        z + 5,
        PALETTE.primer,
        openTop,
      );
    }
    return;
  }
  r.prism(hull(beam * 0.16), z, z + 4, lower, stage === 1 ? openTop : null);
  if (stage === 1) {
    r.caster(...bbox(hull(0)), z, z + 4);
    return;
  }
  r.prism(hull(beam * 0.07), z + 4, z + 8, lower, null);
  r.prism(hull(beam * 0.02), z + 8, z + 10, painted ? 0x23262c : PALETTE.primer, null);
  const deckZ = z + 17;
  const deck: Shader = (X, Y) => {
    const u = alongX ? X : Y;
    const v = alongX ? Y : X;
    if (v < 0.08 || v > beam - 0.08) return darken(upper, 0.8);
    if (stage === 2) return fract(u * 3) < 0.12 ? 0x6b5a50 : 0x5a4c45;
    return fract(u * 10) < 0.08 ? 0x667a64 : 0x7b8f78;
  };
  r.prism(hull(0), z + 10, deckZ, upper, deck);
  r.caster(...bbox(hull(0)), z, deckZ);
  if (stage < 3) return;
  // Palka.
  r.obj();
  for (let u = len * 0.4; u < len * 0.8; u += Math.max(0.9, len * 0.12))
    box(
      u,
      beam * 0.25,
      Math.max(0.6, len * 0.08),
      beam * 0.5,
      deckZ,
      deckZ + 2.5,
      stage >= 5 ? 0x4f7a5a : 0x7d8794,
    );
  // Anjungan di buritan.
  r.obj();
  const su = Math.max(0.25, len * 0.05);
  const sl = Math.max(0.8, len * 0.16);
  const sb = beam * 0.7;
  const sv = (beam - sb) / 2;
  const levels = stage >= 4 ? 3 : 1;
  const white = stage >= 4 ? PALETTE.white : 0xb9b2aa;
  const bridge: Shader = (X, Y, Zw) => {
    const onX = alongX ? Math.abs(X - (su + sl)) < 0.01 : Math.abs(X - (sv + sb)) < 0.01;
    const u = onX ? (alongX ? Y : Y) : X;
    const lz = (Zw - deckZ) % 5;
    if (stage >= 4 && lz > 1.5 && lz < 3.6 && fract(u * 5) > 0.2) {
      if (stage >= 5 && hash2(Math.floor(u * 5), Math.floor(Zw / 5)) > 0.3) r.glow = 0xffe28a;
      return 0x22384f;
    }
    return white;
  };
  box(su, sv, sl, sb, deckZ, deckZ + levels * 5, bridge);
  if (stage >= 4) {
    box(su - 0.08, sv - 0.12, sl + 0.16, sb + 0.24, deckZ + 15, deckZ + 17, 0xf4f7fa);
    r.obj();
    const fu = su + sl * 0.3;
    box(fu, beam / 2 - 0.2, 0.35, 0.4, deckZ + 17, deckZ + 26, (_X, _Y, Zw) =>
      Zw > deckZ + 23 ? 0x1f2228 : Zw > deckZ + 20 && Zw < deckZ + 21.5 ? 0xf2f2f2 : 0xcf3b30,
    );
  }
  if (stage >= 5) {
    r.obj();
    box(su + sl + 0.4, beam / 2 - 0.03, 0.06, 0.06, deckZ + 17, deckZ + 32, PALETTE.steel);
    box(len * 0.82, beam / 2 - 0.03, 0.06, 0.06, deckZ, deckZ + 14, PALETTE.steel);
    r.obj();
    box(su + sl + 0.38, beam / 2 - 0.05, 0.1, 0.1, deckZ + 32, deckZ + 33.5, () => {
      r.glow = 0xffffff;
      return 0xffffff;
    });
  }
}

function bbox(pts: readonly V2[]): [number, number, number, number] {
  let x0 = Infinity;
  let y0 = Infinity;
  let x1 = -Infinity;
  let y1 = -Infinity;
  for (const [x, y] of pts) {
    x0 = Math.min(x0, x);
    y0 = Math.min(y0, y);
    x1 = Math.max(x1, x);
    y1 = Math.max(y1, y);
  }
  return [x0, y0, x1, y1];
}

// ---------------------------------------------------------------- aktor

export type ActorModel = 'worker' | 'workerB' | 'forklift' | 'truck';

/** Aktor kecil di titik (0,0); `back` = menghadap ke -x (berjalan menjauh). */
export function actor(r: Raster, kind: ActorModel, back: boolean, frame = 0): void {
  const f = back ? -1 : 1;
  if (kind === 'worker' || kind === 'workerB') {
    const vest = kind === 'worker' ? PALETTE.safety : 0x1f6fb2;
    r.obj();
    const step = frame % 2 === 0 ? 0.03 : -0.03;
    r.box(-0.05 + step, -0.05, 0.04, 0.1, 0, 3, 0x2a3442);
    r.box(0.01 - step, -0.05, 0.04, 0.1, 0, 3, 0x2a3442);
    r.box(-0.06, -0.06, 0.12, 0.12, 3, 6.5, vest);
    r.box(-0.04, -0.04, 0.08, 0.08, 6.5, 8.3, 0xf1c27d);
    r.box(-0.055, -0.055, 0.11, 0.11, 8.3, 9.4, kind === 'worker' ? 0xffd23f : 0xffffff);
    return;
  }
  if (kind === 'forklift') {
    r.obj();
    r.box(-0.2, -0.18, 0.4, 0.36, 0, 1.2, 0x22252b, { cast: false });
    r.box(-0.18, -0.17, 0.36, 0.34, 1, 5.5, 0xf2c12e);
    r.box(-0.16 - f * 0.02, -0.14, 0.26, 0.28, 5.5, 9.5, 0x2a2e36, { top: 0x3a3f48 });
    r.box(f > 0 ? 0.18 : -0.24, -0.15, 0.06, 0.3, 0.5, 12, 0x3a3f48);
    r.box(f > 0 ? 0.24 : -0.56, -0.13, 0.32, 0.26, 2, 6, 0xa26b3c);
    return;
  }
  r.obj();
  r.box(-0.7, -0.11, 1.4, 0.22, 0.4, 2, 0x22252b, { cast: false });
  const cabX = f > 0 ? 0.36 : -0.7;
  const bodyX = f > 0 ? -0.7 : -0.32;
  r.box(bodyX, -0.15, 1.04, 0.3, 2, 10, 0xe6ebf1, {
    left: (_X, _Y, Z) => (Z > 6 && Z < 7.5 ? 0xd94b4b : 0xe6ebf1),
  });
  r.box(cabX, -0.15, 0.34, 0.3, 2, 9.5, 0xd94b4b, {
    right: (_X, Y, Z) => {
      if (f > 0 && Z > 6 && Z < 8.6 && Math.abs(Y) < 0.11) return 0x1d2c3e;
      if (f > 0 && Z > 3 && Z < 4.5 && Math.abs(Y) > 0.08) {
        r.glow = 0xfff6d0;
        return 0xfff6d0;
      }
      return Z < 3.5 ? 0x2a2e36 : 0xd94b4b;
    },
  });
}

// ---------------------------------------------------------------- pemilih

const OFFICE: Partial<Record<FacilityKind, OfficeStyle>> = {
  headOffice: { floors: 6, wall: 0xeadfc4, accent: 0x1f6fb2, band: 0xcdbf9f },
  commercialOffice: { floors: 4, wall: 0xd8e2ec, accent: 0xff7a1a, curtain: true, glass: 0x3b6a8f },
  estimatingOffice: { floors: 3, wall: 0xc9d6e3, accent: 0x2e9e5b },
  designOffice: { floors: 4, wall: 0xb8c7db, accent: 0x8e44ad, curtain: true, glass: 0x355a7f },
  ppcOffice: { floors: 3, wall: 0xd4dce6, accent: 0xe0a526 },
  procurementOffice: { floors: 3, wall: 0xe0d6c4, accent: 0x1f6fb2 },
  hrdOffice: { floors: 3, wall: 0xe6dccb, accent: 0xd94b4b },
  financeOffice: { floors: 3, wall: 0xe8e0b8, accent: 0x2e7d4f, band: 0xc9be8e },
  legalOffice: { floors: 2, wall: 0xd9cbb5, accent: 0x6b4423, band: 0xbfae94 },
  qcLab: { floors: 2, wall: 0xf2f5f9, accent: 0x1f6fb2, band: 0x9cc3ee },
  rndCenter: { floors: 4, wall: 0x8fd3c9, accent: 0x1f6fb2, curtain: true, glass: 0x2f6f8f },
  clinic: { floors: 2, wall: 0xf7f9fb, accent: 0xd94b4b, cross: 0xe53935, sign: false },
  hsePost: {
    floors: 1,
    wall: 0xf4f7fa,
    accent: 0x2e9e5b,
    cross: 0x2e9e5b,
    sign: false,
    band: 0x2e9e5b,
  },
};

const SHED: Partial<Record<FacilityKind, ShedStyle>> = {
  warehouse: { wall: 0x8ea2b6, roof: 0x3d6e8f, height: 18 },
  cuttingWeldingShop: {
    wall: 0x7d8ea3,
    roof: 0xb5493b,
    height: 22,
    doorGlow: 0xffb85c,
    vents: true,
    skylight: true,
  },
  pipeShop: { wall: 0x8a9db3, roof: 0x5f7590, height: 20, vents: true },
  electricalShop: { wall: 0x9ca3c4, roof: 0x6a6f9a, height: 18, skylight: true },
  paintShop: { wall: 0xa896b4, roof: 0x7d5f8f, height: 20, stacks: 2 },
  machineShop: { wall: 0x8796a8, roof: 0x56687c, height: 20, vents: true, doorGlow: 0xffd28a },
};

/** Tinggi kira-kira tiap model (untuk ukuran raster & kerangka konstruksi). */
export function modelHeight(kind: FacilityKind, level: number): number {
  const o = OFFICE[kind];
  if (o) return 3 + (o.floors + Math.max(0, level - 1)) * 7 + 10;
  const s = SHED[kind];
  if (s) return s.height + 24 + (s.stacks ? 14 : 0);
  if (kind === 'crane50' || kind === 'crane200') return CRANE_TOWER_Z[kind] + 4;
  if (kind === 'flagpole') return 42;
  if (kind === 'anchorStatue') return 32;
  return 24;
}

/** Gambar fasilitas jadi (bukan konstruksi) berukuran w×h petak. */
export function facility(r: Raster, kind: FacilityKind, w: number, h: number, level: number): void {
  const office = OFFICE[kind];
  if (office) {
    officeModel(r, kind, w, h, office, level);
    return;
  }
  const s = SHED[kind];
  if (s) {
    shed(r, w, h, { ...s, height: s.height + Math.max(0, level - 1) * 2 });
    return;
  }
  switch (kind) {
    case 'slipwayS':
    case 'slipwayM':
      slipway(r, w, h);
      return;
    case 'drydockM':
    case 'drydockL':
    case 'drydockXL':
      drydock(r, w, h);
      return;
    case 'crane50':
    case 'crane200':
      craneBase(r, kind, w, h);
      return;
    case 'substation':
      substation(r, w, h);
      return;
    case 'compressor':
      compressor(r, w, h);
      return;
    case 'canteen':
      canteen(r, w, h, 7);
      return;
    case 'serverRoom':
      serverRoom(r, w, h);
      return;
    case 'park':
      park(r, w, h);
      return;
    case 'fence':
      fenceTile(r);
      return;
    case 'flagpole':
      flagpole(r);
      return;
    case 'signboard':
      signboard(r, w, h);
      return;
    case 'anchorStatue':
      anchorStatue(r, w, h);
      return;
    case 'fountain':
      fountain(r, w, h);
      return;
    default:
      pad(r, w, h);
  }
}

function officeModel(
  r: Raster,
  kind: FacilityKind,
  w: number,
  h: number,
  s: OfficeStyle,
  level: number,
): void {
  const floors = s.floors + Math.max(0, level - 1);
  office(r, w, h, { ...s, floors }, kind.length * 13);
}

export function constructionSite(r: Raster, kind: FacilityKind, w: number, h: number): void {
  if (FLAT_SITES.has(kind)) {
    construction(r, w, h, 8);
    return;
  }
  construction(r, w, h, Math.min(40, modelHeight(kind, 1)));
}

const FLAT_SITES = new Set<FacilityKind>([
  'slipwayS',
  'slipwayM',
  'drydockM',
  'drydockL',
  'drydockXL',
  'park',
  'fence',
]);

/** Kapal di atas landasan/dok: posisi lambung di dalam tapak berth w×h. */
export function berthShip(
  r: Raster,
  kind: FacilityKind,
  w: number,
  h: number,
  stage: number,
): void {
  const alongX = w >= h;
  const L = alongX ? w : h;
  const B = alongX ? h : w;
  const dock = kind.startsWith('drydock');
  const len = L - (dock ? 1.6 : 1.2);
  const beam = Math.min(B * 0.62, Math.max(1, len * 0.22));
  const u0 = dock ? 0.7 : 0.6;
  const v0 = (B - beam) / 2;
  ship(r, len, beam, stage, alongX, dock ? -16 : 2, alongX ? [u0, v0] : [v0, u0]);
}
