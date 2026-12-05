/**
 * Rasterizer perangkat lunak untuk "memanggang" sprite pixel-art 3D (tanpa DOM, bisa diuji).
 *
 * Setiap piksel menyimpan kedalaman (z-buffer), posisi dunia, dan id objek. Setelah semua
 * permukaan digambar, `bake()` menambahkan bayangan jatuh (sinar ke matahari diuji terhadap
 * balok-penghalang), oklusi kontak, garis siluet, dan bayangan di tanah sekitar objek.
 *
 * Koordinat: X, Y dalam petak grid; Z dalam piksel art. Proyeksi isometrik 2:1 dengan
 * setengah petak = 16×8 piksel art (sprite ditampilkan 2× di dunia: petak 64×32).
 */

export type V2 = readonly [number, number];
export type V3 = readonly [number, number, number];
/** Mengembalikan 0xRRGGBB; `SKIP` = transparan (jaring/rangka); `MASK` = hanya kedalaman. */
export type Shader = (X: number, Y: number, Z: number, px: number, py: number) => number;
export type Paint = number | Shader;

export const HALF_W = 16;
export const HALF_H = 8;
/** Piksel art per satu satuan tinggi dunia (untuk normal & bayangan). */
export const Z_UNIT = 18;
export const SKIP = -1;
export const MASK = -2;

/** Arah ke matahari (kiri-belakang-atas): sisi +y terang, sisi +x teduh, bayangan jatuh ke kanan. */
const LX = -0.5;
const LY = 0.45;
const LZ = 1;
const LN = Math.hypot(LX, LY, LZ);
const SHADOW = 0.6;
const CONTACT = 0.8;
const EDGE_DEPTH = 0.5;

export function hash2(a: number, b: number): number {
  let h = (Math.imul(a | 0, 374761393) + Math.imul(b | 0, 668265263)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

/** Warna diredupkan faktor k; sisi gelap sedikit kebiruan (cahaya langit). */
export function shadeRgb(c: number, k: number): number {
  let r = ((c >> 16) & 255) * k;
  let g = ((c >> 8) & 255) * k;
  let b = (c & 255) * k;
  if (k < 0.75) {
    const s = 0.75 - k;
    r -= s * 40;
    g -= s * 18;
    b += s * 45;
  }
  return (clamp8(r) << 16) | (clamp8(g) << 8) | clamp8(b);
}

function clamp8(v: number): number {
  return v < 0 ? 0 : v > 255 ? 255 : v | 0;
}

interface Caster {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
  z0: number;
  z1: number;
  id: number;
}

export interface BoxPaint {
  top?: Paint;
  /** Sisi +x (teduh). */
  right?: Paint;
  /** Sisi +y (terang). */
  left?: Paint;
  cast?: boolean;
}

export interface BakedImage {
  width: number;
  height: number;
  /** Posisi titik dunia (0,0,0) di dalam gambar, piksel art. */
  originX: number;
  originY: number;
  /** RGBA siang (warna + bayangan + garis). */
  color: Uint8ClampedArray;
  /** RGBA lampu malam (hanya piksel yang menyala), atau null bila tak ada. */
  glow: Uint8ClampedArray | null;
}

export interface BakeOptions {
  /** Bayangan & oklusi kontak di tanah (Z=0) di sekitar objek. */
  groundShadow?: boolean;
  /** Garis gelap di tepi siluet. */
  outline?: boolean;
}

export class Raster {
  /** Diisi shader untuk piksel yang menyala di malam hari (0xRRGGBB), -1 = tidak. */
  glow = -1;
  private readonly zb: Float32Array;
  private readonly wx: Float32Array;
  private readonly wy: Float32Array;
  private readonly wz: Float32Array;
  private readonly oid: Uint16Array;
  private readonly col: Int32Array;
  private readonly glowBuf: Int32Array;
  private readonly casters: Caster[] = [];
  private id = 0;

  constructor(
    readonly width: number,
    readonly height: number,
    readonly originX: number,
    readonly originY: number,
  ) {
    const n = width * height;
    this.zb = new Float32Array(n).fill(-1e9);
    this.wx = new Float32Array(n);
    this.wy = new Float32Array(n);
    this.wz = new Float32Array(n);
    this.oid = new Uint16Array(n);
    this.col = new Int32Array(n).fill(SKIP);
    this.glowBuf = new Int32Array(n).fill(-1);
  }

  /** Raster yang cukup besar untuk objek w×h petak setinggi maxZ (dipotong saat bake). */
  static forFootprint(w: number, h: number, maxZ: number, minZ = 0, pad = 8): Raster {
    const shadow = Math.ceil(maxZ * 0.9) + pad;
    const width = Math.ceil((w + h) * HALF_W + shadow + pad * 2);
    const height = Math.ceil((w + h) * HALF_H + maxZ - minZ + shadow * 0.3 + pad * 2);
    return new Raster(width, height, Math.ceil(h * HALF_W + pad), Math.ceil(maxZ + pad));
  }

  /** Objek baru: permukaannya tidak membayangi dirinya sendiri. */
  obj(): number {
    this.id++;
    return this.id;
  }

  project(X: number, Y: number, Z: number): { x: number; y: number } {
    return { x: this.originX + HALF_W * (X - Y), y: this.originY + HALF_H * (X + Y) - Z };
  }

  /** Poligon datar sembarang (cembung atau tidak) dengan pencahayaan dari normalnya. */
  face(pts: readonly V3[], paint: Paint): void {
    const n = pts.length;
    if (n < 3) return;
    const sx: number[] = [];
    const sy: number[] = [];
    let minY = Infinity;
    let maxY = -Infinity;
    let nx = 0;
    let ny = 0;
    let nz = 0;
    for (let i = 0; i < n; i++) {
      const a = at(pts, i);
      const b = at(pts, (i + 1) % n);
      const p = this.project(a[0], a[1], a[2]);
      sx.push(p.x);
      sy.push(p.y);
      if (p.y < minY) minY = p.y;
      if (p.y > maxY) maxY = p.y;
      const za = a[2] / Z_UNIT;
      const zb = b[2] / Z_UNIT;
      nx += (a[1] - b[1]) * (za + zb);
      ny += (za - zb) * (a[0] + b[0]);
      nz += (a[0] - b[0]) * (a[1] + b[1]);
    }
    const nl = Math.hypot(nx, ny, nz) || 1;
    nx /= nl;
    ny /= nl;
    nz /= nl;
    // Hadapkan normal ke kamera (arah pandang (1,1,16/18)).
    if (nx + ny + nz * 0.889 < 0) {
      nx = -nx;
      ny = -ny;
      nz = -nz;
    }
    const light = 0.55 + 0.5 * Math.max(0, (nx * LX + ny * LY + nz * LZ) / LN);

    // Bidang atribut linear di layar dari segitiga terbesar.
    let j = -1;
    let k = -1;
    let best = 0.25;
    const x0 = sx[0] ?? 0;
    const y0 = sy[0] ?? 0;
    for (let a = 1; a < n; a++) {
      for (let b = a + 1; b < n; b++) {
        const area = Math.abs(
          ((sx[a] ?? 0) - x0) * ((sy[b] ?? 0) - y0) - ((sx[b] ?? 0) - x0) * ((sy[a] ?? 0) - y0),
        );
        if (area > best) {
          best = area;
          j = a;
          k = b;
        }
      }
    }
    if (j < 0) return;
    const xj = sx[j] ?? 0;
    const yj = sy[j] ?? 0;
    const xk = sx[k] ?? 0;
    const yk = sy[k] ?? 0;
    const det = (xj - x0) * (yk - y0) - (xk - x0) * (yj - y0);
    const pj = at(pts, j);
    const pk = at(pts, k);
    const p0 = at(pts, 0);
    const plane = (a0: number, a1: number, a2: number): [number, number, number] => {
      const a = ((a1 - a0) * (yk - y0) - (a2 - a0) * (yj - y0)) / det;
      const b = ((xj - x0) * (a2 - a0) - (xk - x0) * (a1 - a0)) / det;
      return [a, b, a0 - a * x0 - b * y0];
    };
    const [xa, xb, xc] = plane(p0[0], pj[0], pk[0]);
    const [ya, yb, yc] = plane(p0[1], pj[1], pk[1]);
    const [za, zb, zc] = plane(p0[2], pj[2], pk[2]);

    const shader = typeof paint === 'number' ? null : paint;
    const flat = typeof paint === 'number' ? (paint < 0 ? paint : shadeRgb(paint, light)) : 0;
    const top = Math.max(0, Math.floor(minY));
    const bottom = Math.min(this.height - 1, Math.ceil(maxY));
    const xs: number[] = [];
    for (let y = top; y <= bottom; y++) {
      const cy = y + 0.5;
      xs.length = 0;
      for (let i = 0; i < n; i++) {
        const i2 = (i + 1) % n;
        const ya1 = sy[i] ?? 0;
        const yb1 = sy[i2] ?? 0;
        if ((ya1 <= cy && yb1 > cy) || (yb1 <= cy && ya1 > cy)) {
          const xa1 = sx[i] ?? 0;
          xs.push(xa1 + ((cy - ya1) / (yb1 - ya1)) * ((sx[i2] ?? 0) - xa1));
        }
      }
      if (xs.length < 2) continue;
      xs.sort((u, v) => u - v);
      for (let s = 0; s + 1 < xs.length; s += 2) {
        const from = Math.max(0, Math.ceil((xs[s] ?? 0) - 0.5));
        const to = Math.min(this.width - 1, Math.ceil((xs[s + 1] ?? 0) - 0.5) - 1);
        for (let x = from; x <= to; x++) {
          const cx = x + 0.5;
          const X = xa * cx + xb * cy + xc;
          const Y = ya * cx + yb * cy + yc;
          const Z = za * cx + zb * cy + zc;
          const d = X + Y + Z / HALF_W;
          const i = y * this.width + x;
          if (d < (this.zb[i] ?? 0)) continue;
          let c = flat;
          this.glow = -1;
          if (shader) {
            const raw = shader(X, Y, Z, x, y);
            c = raw < 0 ? raw : shadeRgb(raw, light);
          }
          if (c === SKIP) continue;
          this.zb[i] = d;
          this.wx[i] = X;
          this.wy[i] = Y;
          this.wz[i] = Z;
          this.oid[i] = this.id;
          this.col[i] = c;
          this.glowBuf[i] = c === MASK ? -1 : this.glow;
        }
      }
    }
  }

  /** Penghalang bayangan berbentuk balok (koordinat dunia, Z piksel). */
  caster(x0: number, y0: number, x1: number, y1: number, z0: number, z1: number): void {
    this.casters.push({ x0, y0, x1, y1, z0: z0 / Z_UNIT, z1: z1 / Z_UNIT, id: this.id });
  }

  /** Balok: hanya sisi atas, +x, dan +y yang pernah terlihat dari sudut kamera ini. */
  box(
    x: number,
    y: number,
    w: number,
    h: number,
    z0: number,
    z1: number,
    paint: Paint,
    o: BoxPaint = {},
  ): void {
    this.face(
      [
        [x, y, z1],
        [x + w, y, z1],
        [x + w, y + h, z1],
        [x, y + h, z1],
      ],
      o.top ?? paint,
    );
    this.face(
      [
        [x + w, y, z0],
        [x + w, y + h, z0],
        [x + w, y + h, z1],
        [x + w, y, z1],
      ],
      o.right ?? paint,
    );
    this.face(
      [
        [x, y + h, z0],
        [x + w, y + h, z0],
        [x + w, y + h, z1],
        [x, y + h, z1],
      ],
      o.left ?? paint,
    );
    if (o.cast !== false) this.caster(x, y, x + w, y + h, z0, z1);
  }

  /** Prisma tegak dari poligon cembung di bidang XY. `top` null = tanpa tutup. */
  prism(pts: readonly V2[], z0: number, z1: number, side: Paint, top: Paint | null): void {
    let cx = 0;
    let cy = 0;
    for (const p of pts) {
      cx += p[0];
      cy += p[1];
    }
    cx /= pts.length;
    cy /= pts.length;
    for (let i = 0; i < pts.length; i++) {
      const a = at(pts, i);
      const b = at(pts, (i + 1) % pts.length);
      let nx = b[1] - a[1];
      let ny = a[0] - b[0];
      if (nx * ((a[0] + b[0]) / 2 - cx) + ny * ((a[1] + b[1]) / 2 - cy) < 0) {
        nx = -nx;
        ny = -ny;
      }
      if (nx + ny <= 0) continue;
      this.face(
        [
          [a[0], a[1], z0],
          [b[0], b[1], z0],
          [b[0], b[1], z1],
          [a[0], a[1], z1],
        ],
        side,
      );
    }
    if (top !== null)
      this.face(
        pts.map((p): V3 => [p[0], p[1], z1]),
        top,
      );
  }

  /** Tabung tegak (tangki, tiang) sebagai prisma bersisi banyak. */
  cylinder(
    cx: number,
    cy: number,
    radius: number,
    z0: number,
    z1: number,
    side: Paint,
    top: Paint | null,
    segments = 12,
  ): void {
    const pts: V2[] = [];
    for (let i = 0; i < segments; i++) {
      const a = (i / segments) * Math.PI * 2;
      pts.push([cx + Math.cos(a) * radius, cy + Math.sin(a) * radius]);
    }
    this.prism(pts, z0, z1, side, top);
    this.caster(cx - radius * 0.8, cy - radius * 0.8, cx + radius * 0.8, cy + radius * 0.8, z0, z1);
  }

  /** Limas (payung, atap runcing). */
  pyramid(cx: number, cy: number, half: number, z0: number, apex: number, paint: Paint): void {
    const c: V2[] = [
      [cx - half, cy - half],
      [cx + half, cy - half],
      [cx + half, cy + half],
      [cx - half, cy + half],
    ];
    for (let i = 0; i < 4; i++) {
      const a = at(c, i);
      const b = at(c, (i + 1) % 4);
      this.face(
        [
          [a[0], a[1], z0],
          [b[0], b[1], z0],
          [cx, cy, apex],
        ],
        paint,
      );
    }
  }

  /** Bola berbayang dengan dithering 4 tingkat (pohon, asap). `palette` gelap → terang. */
  sphere(X: number, Y: number, Z: number, r: number, palette: readonly number[]): void {
    const c = this.project(X, Y, Z);
    const sx = Math.round(c.x);
    const sy = Math.round(c.y);
    const d0 = X + Y + Z / HALF_W;
    const R = r / 22;
    const bayer = [0, 0.5, 0.75, 0.25];
    for (let dy = -r; dy <= r; dy++) {
      for (let dx = -r; dx <= r; dx++) {
        const q = (dx * dx + dy * dy) / (r * r);
        if (q > 1) continue;
        const x = sx + dx;
        const y = sy + dy;
        if (x < 0 || y < 0 || x >= this.width || y >= this.height) continue;
        const nz = Math.sqrt(1 - q);
        const d = d0 + nz * R * 2.4;
        const i = y * this.width + x;
        if (d < (this.zb[i] ?? 0)) continue;
        const l = Math.max(0, (-0.55 * (dx / r) - 0.65 * (dy / r) + 0.5 * nz) / 0.98);
        const leaf = hash2(x * 3 + 1, y * 5 + 2) * 0.35 - 0.17;
        let idx = Math.floor((l + leaf) * 3.2 + (bayer[(y & 1) * 2 + (x & 1)] ?? 0));
        idx = idx < 0 ? 0 : idx > palette.length - 1 ? palette.length - 1 : idx;
        this.zb[i] = d;
        this.wx[i] = X + nz * R * 0.5;
        this.wy[i] = Y + nz * R * 0.5;
        this.wz[i] = Z - dy;
        this.oid[i] = this.id;
        this.col[i] = palette[idx] ?? 0;
        this.glowBuf[i] = -1;
      }
    }
    this.caster(X - R * 0.7, Y - R * 0.7, X + R * 0.7, Y + R * 0.7, Z - r, Z + r);
  }

  private inShadow(X: number, Y: number, zu: number, id: number): boolean {
    for (const o of this.casters) {
      if (o.id === id || o.z1 <= zu || o.x0 >= X || o.y1 <= Y) continue;
      let t0 = 1e-4;
      let t1 = 1e9;
      let a = (o.x1 - X) / LX;
      let b = (o.x0 - X) / LX;
      if (a > t0) t0 = a;
      if (b < t1) t1 = b;
      if (t0 > t1) continue;
      a = (o.y0 - Y) / LY;
      b = (o.y1 - Y) / LY;
      if (a > t0) t0 = a;
      if (b < t1) t1 = b;
      if (t0 > t1) continue;
      a = (o.z0 - zu) / LZ;
      b = (o.z1 - zu) / LZ;
      if (a > t0) t0 = a;
      if (b < t1) t1 = b;
      if (t0 > t1) continue;
      return true;
    }
    return false;
  }

  private contact(X: number, Y: number, zu: number, id: number): boolean {
    for (const o of this.casters) {
      if (o.id === id || Math.abs(o.z0 - zu) > 0.06) continue;
      const near = X > o.x0 - 0.12 && X < o.x1 + 0.12 && Y > o.y0 - 0.12 && Y < o.y1 + 0.12;
      const inside = X > o.x0 && X < o.x1 && Y > o.y0 && Y < o.y1;
      if (near && !inside) return true;
    }
    return false;
  }

  /** Selesaikan: bayangan, oklusi kontak, garis siluet, lalu potong ke isi. */
  bake(options: BakeOptions = {}): BakedImage {
    const { width: W, height: H } = this;
    const ground = options.groundShadow ?? true;
    const outline = options.outline ?? true;
    const color = new Uint8ClampedArray(W * H * 4);
    const glow = new Uint8ClampedArray(W * H * 4);
    let anyGlow = false;
    const filled = (i: number) => (this.zb[i] ?? 0) > -1e8 && (this.col[i] ?? 0) !== MASK;
    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W; x++) {
        const i = y * W + x;
        const o = i * 4;
        if (!filled(i)) {
          if (!ground) continue;
          // Titik tanah di bawah piksel ini (Z=0).
          const a = (x + 0.5 - this.originX) / HALF_W;
          const b = (y + 0.5 - this.originY) / HALF_H;
          const X = (a + b) / 2;
          const Y = (b - a) / 2;
          if (this.inShadow(X, Y, 0, -1)) {
            color[o] = 12;
            color[o + 1] = 20;
            color[o + 2] = 46;
            color[o + 3] = 96;
          } else if (this.contact(X, Y, 0, -1)) {
            color[o] = 12;
            color[o + 1] = 18;
            color[o + 2] = 36;
            color[o + 3] = 54;
          }
          continue;
        }
        const d = this.zb[i] ?? 0;
        const c = this.col[i] ?? 0;
        let r = (c >> 16) & 255;
        let g = (c >> 8) & 255;
        let bl = c & 255;
        const X = this.wx[i] ?? 0;
        const Y = this.wy[i] ?? 0;
        const zu = (this.wz[i] ?? 0) / Z_UNIT;
        const id = this.oid[i] ?? 0;
        let m = 1;
        if (this.inShadow(X, Y, zu, id)) m = SHADOW;
        else if (this.contact(X, Y, zu, id)) m = CONTACT;
        if (m < 1) {
          const s = 1 - m;
          r = r * m - s * 18;
          g = g * m - s * 4;
          bl = bl * m + s * 38;
        }
        if (outline) {
          const edge = (j: number, ok: boolean) =>
            ok && (!filled(j) || d - (this.zb[j] ?? 0) > EDGE_DEPTH);
          if (
            edge(i - 1, x > 0) ||
            edge(i + 1, x < W - 1) ||
            edge(i - W, y > 0) ||
            edge(i + W, y < H - 1) ||
            x === 0 ||
            y === 0 ||
            x === W - 1 ||
            y === H - 1
          ) {
            r *= 0.6;
            g *= 0.6;
            bl *= 0.68;
          }
        }
        color[o] = clamp8(r);
        color[o + 1] = clamp8(g);
        color[o + 2] = clamp8(bl);
        color[o + 3] = 255;
        const gc = this.glowBuf[i] ?? -1;
        if (gc >= 0) {
          anyGlow = true;
          glow[o] = (gc >> 16) & 255;
          glow[o + 1] = (gc >> 8) & 255;
          glow[o + 2] = gc & 255;
          glow[o + 3] = 255;
        }
      }
    }
    return crop(color, anyGlow ? glow : null, W, H, this.originX, this.originY);
  }
}

function at<T>(list: readonly T[], i: number): T {
  const v = list[i];
  if (v === undefined) throw new RangeError(`index ${String(i)}`);
  return v;
}

function crop(
  color: Uint8ClampedArray,
  glow: Uint8ClampedArray | null,
  W: number,
  H: number,
  originX: number,
  originY: number,
): BakedImage {
  let x0 = W;
  let y0 = H;
  let x1 = -1;
  let y1 = -1;
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const a = (y * W + x) * 4 + 3;
      if ((color[a] ?? 0) > 0 || (glow?.[a] ?? 0) > 0) {
        if (x < x0) x0 = x;
        if (x > x1) x1 = x;
        if (y < y0) y0 = y;
        if (y > y1) y1 = y;
      }
    }
  }
  if (x1 < 0) {
    return { width: 1, height: 1, originX, originY, color: new Uint8ClampedArray(4), glow: null };
  }
  const w = x1 - x0 + 1;
  const h = y1 - y0 + 1;
  const cut = (src: Uint8ClampedArray) => {
    const out = new Uint8ClampedArray(w * h * 4);
    for (let y = 0; y < h; y++) {
      const from = ((y + y0) * W + x0) * 4;
      out.set(src.subarray(from, from + w * 4), y * w * 4);
    }
    return out;
  };
  return {
    width: w,
    height: h,
    originX: originX - x0,
    originY: originY - y0,
    color: cut(color),
    glow: glow ? cut(glow) : null,
  };
}
