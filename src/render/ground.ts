import type { Texture } from 'pixi.js';
import { hash2 } from './raster';
import { imageTexture } from './sprites';

/** Tekstur petak tanah pixel-art 32×16 (art), tersusun rapat tanpa celah. */
export type TileKind = 'grass' | 'locked' | 'water' | 'roadX' | 'roadY' | 'road' | 'gate' | 'quay';

export const TILE_ART_W = 32;
export const TILE_ART_H = 16;
const VARIANTS = 4;

type Rgb = readonly [number, number, number];
const rgb = (c: number): Rgb => [(c >> 16) & 255, (c >> 8) & 255, c & 255];

/** Warna piksel pada posisi (u,v) ∈ [0,1)² di petak, varian `n`. */
function pixel(kind: TileKind, u: number, v: number, px: number, py: number, n: number): Rgb {
  const h = hash2(px * 7 + n * 131, py * 13 + n * 17);
  switch (kind) {
    case 'grass':
      if (h > 0.993) return rgb(h > 0.997 ? 0xf4e04d : 0xe8637a);
      return rgb(h < 0.16 ? 0x539634 : h > 0.88 ? 0x6db748 : 0x5fa63c);
    case 'locked': {
      if ((px + py * 2) % 8 === 0) return rgb(0x2e3a33);
      return rgb(h < 0.2 ? 0x34433a : 0x3a4a3f);
    }
    case 'water': {
      const w = Math.sin((u + n * 0.25) * 9 + v * 5) + Math.sin(v * 11 - u * 4 + n);
      if (h > 0.994) return rgb(0xd8ecfb);
      return rgb(w > 1.3 ? 0x5ea3e2 : w < -1.2 ? 0x24599c : 0x2f72bb);
    }
    case 'quay': {
      if (u > 0.9) return rgb(u > 0.95 ? 0xf2b705 : 0x2a2e36);
      if (u < 0.04 || v < 0.04) return rgb(0x8d949b);
      return rgb(h < 0.18 ? 0xa1a8af : 0xadb3b9);
    }
    default: {
      const base = h < 0.25 ? 0x4a4f57 : 0x50555e;
      if (kind === 'gate') {
        if (Math.abs(v - 0.5) < 0.07) return rgb(Math.floor(u * 8) % 2 ? 0xff7a1a : 0xf4f7fa);
        return rgb(base);
      }
      if (kind === 'roadX') {
        if (v < 0.07 || v > 0.93) return rgb(0xc4c8cd);
        if (Math.abs(v - 0.5) < 0.05 && u > 0.15 && u < 0.6) return rgb(0xf3e3a0);
      }
      if (kind === 'roadY') {
        if (u < 0.07 || u > 0.93) return rgb(0xc4c8cd);
        if (Math.abs(u - 0.5) < 0.05 && v > 0.15 && v < 0.6) return rgb(0xf3e3a0);
      }
      return rgb(base);
    }
  }
}

export function makeTileTextures(): Record<TileKind, Texture[]> {
  const kinds: TileKind[] = ['grass', 'locked', 'water', 'roadX', 'roadY', 'road', 'gate', 'quay'];
  const out = {} as Record<TileKind, Texture[]>;
  for (const kind of kinds) {
    const list: Texture[] = [];
    for (let n = 0; n < VARIANTS; n++) {
      const data = new Uint8ClampedArray(TILE_ART_W * TILE_ART_H * 4);
      for (let py = 0; py < TILE_ART_H; py++) {
        for (let px = 0; px < TILE_ART_W; px++) {
          // Pusat piksel → koordinat grid lokal; aturan setengah-terbuka agar petak bertaut rapat.
          const a = (px + 0.5 - TILE_ART_W / 2) / (TILE_ART_W / 2);
          const b = (py + 0.5) / (TILE_ART_H / 2);
          const u = (a + b) / 2;
          const v = (b - a) / 2;
          if (u < 0 || u >= 1 || v < 0 || v >= 1) continue;
          const [r, g, bl] = pixel(kind, u, v, px, py, n);
          const o = (py * TILE_ART_W + px) * 4;
          data[o] = r;
          data[o + 1] = g;
          data[o + 2] = bl;
          data[o + 3] = 255;
        }
      }
      list.push(imageTexture(TILE_ART_W, TILE_ART_H, data));
    }
    out[kind] = list;
  }
  return out;
}

/** Varian petak deterministik dari posisinya. */
export function tileVariant(x: number, y: number): number {
  return Math.floor(hash2(x * 31 + 7, y * 17 + 3) * VARIANTS);
}
