/** Proyeksi isometrik 2:1. Titik grid (gx, gy) → piksel dunia; (0,0) = sudut atas petak (0,0). */
export const TILE_W = 64;
export const TILE_H = 32;

export interface Point {
  x: number;
  y: number;
}

export function gridToScreen(gx: number, gy: number): Point {
  return { x: ((gx - gy) * TILE_W) / 2, y: ((gx + gy) * TILE_H) / 2 };
}

/** Piksel dunia → petak (dibulatkan ke bawah). */
export function screenToTile(px: number, py: number): Point {
  const a = px / (TILE_W / 2);
  const b = py / (TILE_H / 2);
  return { x: Math.floor((a + b) / 2), y: Math.floor((b - a) / 2) };
}

/** Empat sudut belah ketupat sebuah persegi grid (atas, kanan, bawah, kiri). */
export function rectCorners(
  x: number,
  y: number,
  w: number,
  h: number,
): [Point, Point, Point, Point] {
  return [
    gridToScreen(x, y),
    gridToScreen(x + w, y),
    gridToScreen(x + w, y + h),
    gridToScreen(x, y + h),
  ];
}

/** Petak-petak garis lurus berbentuk L dari a ke b (horizontal dulu, lalu vertikal). */
export function lPath(a: Point, b: Point): Point[] {
  const tiles: Point[] = [];
  const stepX = Math.sign(b.x - a.x);
  for (let x = a.x; x !== b.x; x += stepX) tiles.push({ x, y: a.y });
  const stepY = Math.sign(b.y - a.y);
  for (let y = a.y; y !== b.y; y += stepY) tiles.push({ x: b.x, y });
  tiles.push({ x: b.x, y: b.y });
  return tiles;
}
