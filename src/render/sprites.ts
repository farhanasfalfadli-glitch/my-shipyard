import { Texture } from 'pixi.js';
import type { FacilityKind } from '../engine';
import {
  actor,
  berthShip,
  CRANE_REACH,
  constructionSite,
  craneJib,
  facility,
  modelHeight,
  type ActorModel,
} from './models';
import { Raster, type BakedImage } from './raster';

/** Satu piksel art = 2 piksel dunia (petak dunia 64×32, petak art 32×16). */
export const ART_SCALE = 2;
/** Jumlah sudut jib crane yang dipanggang. */
export const JIB_FRAMES = 16;

export interface BakedSprite {
  texture: Texture;
  glow: Texture | null;
  /** Titik lokal (0,0,0) dalam piksel art di tekstur. */
  originX: number;
  originY: number;
}

export function imageTexture(width: number, height: number, data: Uint8ClampedArray): Texture {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('canvas 2d tidak tersedia');
  ctx.putImageData(new ImageData(new Uint8ClampedArray(data), width, height), 0, 0);
  const texture = Texture.from(canvas);
  texture.source.scaleMode = 'nearest';
  return texture;
}

function toSprite(img: BakedImage): BakedSprite {
  return {
    texture: imageTexture(img.width, img.height, img.color),
    glow: img.glow ? imageTexture(img.width, img.height, img.glow) : null,
    originX: img.originX,
    originY: img.originY,
  };
}

/**
 * Cache sprite 3D yang dipanggang sekali per kunci (jenis, ukuran, level, tahap...).
 * Memanggang di CPU hanya terjadi saat sesuatu yang baru muncul; tiap frame GPU cukup
 * menggambar tekstur.
 */
export class SpriteBank {
  private readonly cache = new Map<string, BakedSprite>();

  private bake(key: string, make: () => BakedImage): BakedSprite {
    let s = this.cache.get(key);
    if (!s) {
      s = toSprite(make());
      this.cache.set(key, s);
    }
    return s;
  }

  /** Gedung jadi/konstruksi; `shipStage` = kapal di berth ini (tahap 0..5) atau null. */
  facility(
    kind: FacilityKind,
    w: number,
    h: number,
    level: number,
    building: boolean,
    shipStage: number | null = null,
  ): BakedSprite {
    const ship = shipStage === null || building ? '' : `:s${String(shipStage)}`;
    return this.bake(
      `f:${kind}:${String(w)}x${String(h)}:${String(level)}:${building ? 'c' : 'b'}${ship}`,
      () => {
        const r = Raster.forFootprint(
          w,
          h,
          Math.max(modelHeight(kind, level), shipStage === null ? 0 : 64) + 12,
          -20,
        );
        if (building) constructionSite(r, kind, w, h);
        else {
          facility(r, kind, w, h, level);
          if (shipStage !== null) berthShip(r, kind, w, h, shipStage);
        }
        return r.bake();
      },
    );
  }

  jib(kind: 'crane50' | 'crane200', frame: number): BakedSprite {
    const f = ((frame % JIB_FRAMES) + JIB_FRAMES) % JIB_FRAMES;
    return this.bake(`j:${kind}:${String(f)}`, () => {
      const reach = CRANE_REACH[kind];
      const size = reach * 2 + 2;
      const r = Raster.forFootprint(size, size, 30, -40);
      // Titik putar di tengah raster.
      const shifted = new Raster(r.width, r.height, r.originX, r.originY + (reach + 1) * 16);
      craneJib(shifted, kind, (f / JIB_FRAMES) * Math.PI * 2, 26);
      return shifted.bake({ groundShadow: false });
    });
  }

  actor(kind: ActorModel, back: boolean, frame = 0): BakedSprite {
    return this.bake(`a:${kind}:${back ? 'b' : 'f'}:${String(frame)}`, () => {
      const r = new Raster(80, 60, 40, 30);
      actor(r, kind, back, frame);
      return r.bake({ groundShadow: true });
    });
  }

  destroy(): void {
    for (const s of this.cache.values()) {
      s.texture.destroy(true);
      s.glow?.destroy(true);
    }
    this.cache.clear();
  }
}
