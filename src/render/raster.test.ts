import { describe, expect, it } from 'vitest';
import { FACILITIES } from '../data/facilities';
import type { FacilityKind } from '../engine';
import { berthShip, constructionSite, craneJib, facility, modelHeight, shipStage } from './models';
import { Raster, SKIP } from './raster';

const px = (img: { width: number; color: Uint8ClampedArray }, x: number, y: number) => {
  const o = (y * img.width + x) * 4;
  return [img.color[o] ?? 0, img.color[o + 1] ?? 0, img.color[o + 2] ?? 0, img.color[o + 3] ?? 0];
};
const brightness = (c: number[]) => (c[0] ?? 0) + (c[1] ?? 0) + (c[2] ?? 0);

describe('rasterizer sprite 3D', () => {
  it('balok: atap paling terang, sisi +y lebih terang dari sisi +x', () => {
    const r = Raster.forFootprint(2, 2, 20);
    r.obj();
    r.box(0, 0, 2, 2, 0, 20, 0xc0c0c0);
    const img = r.bake({ groundShadow: false, outline: false });
    const at = (X: number, Y: number, Z: number) => {
      const p = r.project(X, Y, Z);
      return px(img, Math.floor(p.x - (r.originX - img.originX)), Math.floor(p.y - (r.originY - img.originY)));
    };
    const top = brightness(at(1, 1, 20));
    const left = brightness(at(1, 2, 10));
    const right = brightness(at(2, 1, 10));
    expect(top).toBeGreaterThan(left);
    expect(left).toBeGreaterThan(right);
  });

  it('kedalaman: benda di depan menutupi benda di belakang apa pun urutan gambarnya', () => {
    const r = new Raster(120, 120, 60, 60);
    r.obj();
    r.box(0.5, 0.5, 0.5, 0.5, 0, 10, 0xff0000);
    r.obj();
    r.box(0, 0, 0.5, 0.5, 0, 30, 0x0000ff);
    const img = r.bake({ groundShadow: false, outline: false });
    const p = r.project(0.75, 0.75, 10);
    const c = px(img, Math.floor(p.x - (r.originX - img.originX)), Math.floor(p.y - (r.originY - img.originY)));
    expect(c[0] ?? 0).toBeGreaterThan(c[2] ?? 0);
  });

  it('bayangan jatuh ke kanan di tanah dan menggelapkan atap di sebelahnya', () => {
    const r = Raster.forFootprint(4, 2, 40);
    r.obj();
    r.box(0, 0.5, 1, 1, 0, 40, 0xc0c0c0);
    r.obj();
    r.box(1.6, 0.5, 1, 1, 0, 6, 0xc0c0c0);
    const img = r.bake({ outline: false });
    const shiftX = r.originX - img.originX;
    const shiftY = r.originY - img.originY;
    const sample = (X: number, Y: number, Z: number) => {
      const p = r.project(X, Y, Z);
      return px(img, Math.floor(p.x - shiftX), Math.floor(p.y - shiftY));
    };
    // Atap balok rendah tepat di kanan menara: teduh; ujung jauhnya terang.
    expect(brightness(sample(1.7, 0.9, 6))).toBeLessThan(brightness(sample(2.55, 1.45, 6)));
    // Tanah di kanan-belakang menara berbayang (semi transparan), di kiri tidak.
    expect(sample(1.3, 0.3, 0)[3]).toBeGreaterThan(0);
    expect(sample(-0.6, 1.6, 0)[3]).toBe(0);
  });

  it('shader SKIP membuat piksel berlubang (jaring)', () => {
    const r = new Raster(80, 80, 40, 40);
    r.obj();
    r.box(0, 0, 1, 1, 0, 10, () => SKIP);
    const img = r.bake({ groundShadow: false });
    expect(img.width).toBe(1);
  });

  it('memotong gambar ke isi dan menggeser titik asal', () => {
    const r = new Raster(200, 200, 100, 100);
    r.obj();
    r.box(0, 0, 1, 1, 0, 5, 0x808080);
    const img = r.bake({ groundShadow: false });
    expect(img.width).toBeLessThan(40);
    expect(img.height).toBeLessThan(30);
    expect(img.originX).toBeGreaterThan(0);
    expect(img.originY).toBeGreaterThan(0);
  });
});

describe('model galangan', () => {
  const kinds = Object.keys(FACILITIES) as FacilityKind[];

  it('setiap jenis fasilitas punya model jadi & konstruksi yang tidak kosong', () => {
    for (const kind of kinds) {
      const { width: w, height: h } = FACILITIES[kind];
      for (const build of [false, true]) {
        const r = Raster.forFootprint(w, h, modelHeight(kind, 1) + 12, -20);
        if (build) constructionSite(r, kind, w, h);
        else facility(r, kind, w, h, 1);
        const img = r.bake();
        expect(img.width, `${kind} ${String(build)}`).toBeGreaterThan(8);
        expect(img.height, `${kind} ${String(build)}`).toBeGreaterThan(8);
      }
    }
  });

  it('gedung kantor punya jendela yang menyala malam hari', () => {
    const r = Raster.forFootprint(3, 3, modelHeight('headOffice', 1) + 12);
    facility(r, 'headOffice', 3, 3, 1);
    const img = r.bake();
    expect(img.glow).not.toBeNull();
  });

  it('level lebih tinggi = gedung lebih tinggi', () => {
    const tall = (level: number) => {
      const r = Raster.forFootprint(3, 3, modelHeight('designOffice', level) + 12);
      facility(r, 'designOffice', 3, 3, level);
      return r.bake({ groundShadow: false }).height;
    };
    expect(tall(4)).toBeGreaterThan(tall(1));
  });

  it('kapal tumbuh per tahap: 6 tahap, makin tinggi makin lengkap', () => {
    expect(shipStage(0)).toBe(0);
    expect(shipStage(0.5)).toBe(3);
    expect(shipStage(1)).toBe(5);
    const height = (stage: number) => {
      const r = Raster.forFootprint(10, 4, 80, -20);
      facility(r, 'slipwayS', 10, 4, 1);
      berthShip(r, 'slipwayS', 10, 4, stage);
      return r.bake({ groundShadow: false }).height;
    };
    expect(height(5)).toBeGreaterThan(height(2));
    expect(height(2)).toBeGreaterThan(height(0));
  });

  it('jib crane digambar di semua sudut', () => {
    for (let i = 0; i < 4; i++) {
      const r = Raster.forFootprint(10, 10, 30, -40);
      const pivot = new Raster(r.width, r.height, r.originX, r.originY + 5 * 16);
      craneJib(pivot, 'crane50', (i / 4) * Math.PI * 2, 20);
      expect(pivot.bake({ groundShadow: false }).width).toBeGreaterThan(20);
    }
  });
});
