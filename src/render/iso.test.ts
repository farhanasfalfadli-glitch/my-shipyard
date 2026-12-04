import { describe, expect, it } from 'vitest';
import { TILE_H, TILE_W, gridToScreen, lPath, screenToTile } from './iso';

describe('proyeksi isometrik', () => {
  it('pusat petak kembali ke petak yang sama', () => {
    for (const [x, y] of [
      [0, 0],
      [5, 3],
      [47, 31],
      [12, 0],
    ] as const) {
      const corner = gridToScreen(x, y);
      expect(screenToTile(corner.x, corner.y + TILE_H / 2)).toEqual({ x, y });
      expect(screenToTile(corner.x + TILE_W / 4, corner.y + TILE_H / 2)).toEqual({ x, y });
    }
  });

  it('lPath berbentuk L dan memuat kedua ujung', () => {
    expect(lPath({ x: 1, y: 1 }, { x: 3, y: 0 })).toEqual([
      { x: 1, y: 1 },
      { x: 2, y: 1 },
      { x: 3, y: 1 },
      { x: 3, y: 0 },
    ]);
    expect(lPath({ x: 2, y: 2 }, { x: 2, y: 2 })).toEqual([{ x: 2, y: 2 }]);
  });
});
