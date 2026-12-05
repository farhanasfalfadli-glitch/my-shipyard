import type { CoverageType, FacilityKind } from '../engine';

/** Warna & tinggi kotak isometrik per jenis gedung (art sendiri, tanpa aset luar). */
export const BUILDING_STYLE: Record<FacilityKind, { color: number; height: number }> = {
  slipwayS: { color: 0x8a96a8, height: 4 },
  slipwayM: { color: 0x8a96a8, height: 4 },
  drydockM: { color: 0x6f7c8f, height: 6 },
  drydockL: { color: 0x6f7c8f, height: 6 },
  drydockXL: { color: 0x6f7c8f, height: 6 },
  cuttingWeldingShop: { color: 0x5b6b82, height: 44 },
  crane50: { color: 0xffb000, height: 70 },
  crane200: { color: 0xffb000, height: 100 },
  warehouse: { color: 0x3d6e8f, height: 34 },
  headOffice: { color: 0xd9e2ee, height: 60 },
  substation: { color: 0xffd23f, height: 18 },
  compressor: { color: 0x4f8fd6, height: 18 },
  hsePost: { color: 0x3fbf6f, height: 16 },
  clinic: { color: 0xf2f5f9, height: 22 },
  canteen: { color: 0xff9a4d, height: 20 },
  park: { color: 0x2f9e44, height: 2 },
  commercialOffice: { color: 0xb8c7db, height: 40 },
  estimatingOffice: { color: 0xa9b9cf, height: 34 },
  designOffice: { color: 0x9fb3cc, height: 38 },
  ppcOffice: { color: 0xaabdd4, height: 34 },
  procurementOffice: { color: 0xb3c1d4, height: 32 },
  pipeShop: { color: 0x5f7590, height: 38 },
  electricalShop: { color: 0x6a6f9a, height: 34 },
  paintShop: { color: 0x7d5f8f, height: 36 },
  machineShop: { color: 0x56687c, height: 36 },
  qcLab: { color: 0xe6edf5, height: 22 },
  hrdOffice: { color: 0xc5d1e0, height: 30 },
  financeOffice: { color: 0xd0c48a, height: 32 },
  legalOffice: { color: 0xc9b9a3, height: 28 },
  serverRoom: { color: 0x3b4f6b, height: 20 },
  rndCenter: { color: 0x8fd3c9, height: 42 },
  fence: { color: 0x9aa5b4, height: 6 },
  flagpole: { color: 0xd9e2ee, height: 4 },
  signboard: { color: 0x1f6fb2, height: 12 },
  anchorStatue: { color: 0x7a8696, height: 8 },
  fountain: { color: 0xc8d3e0, height: 5 },
};

export const OVERLAY_COLOR: Record<CoverageType, number> = {
  power: 0xffd23f,
  air: 0x4fc3f7,
  hse: 0x3fbf6f,
  health: 0xff5c5c,
  food: 0xff9a4d,
  leisure: 0x9be15d,
};

export const COLORS = {
  background: 0x070e1a,
  land: 0x34443a,
  landAlt: 0x31403a,
  /** Lahan yang belum dibeli. */
  landLocked: 0x1c2530,
  landLockedAlt: 0x1a222c,
  blockEdge: 0x4a5a6e,
  water: 0x1c4f7a,
  waterAlt: 0x1a4870,
  shore: 0xc9b98a,
  road: 0x4a4f57,
  roadLine: 0x6b717a,
  gate: 0xff7a1a,
  valid: 0x3fbf6f,
  invalid: 0xff5c5c,
  selection: 0xffffff,
  hull: 0xc0392b,
  hullDeck: 0xe8edf3,
};

/** Gelapkan/terangkan warna untuk sisi kotak. */
export function shade(color: number, factor: number): number {
  const r = Math.min(255, Math.round(((color >> 16) & 0xff) * factor));
  const g = Math.min(255, Math.round(((color >> 8) & 0xff) * factor));
  const b = Math.min(255, Math.round((color & 0xff) * factor));
  return (r << 16) | (g << 8) | b;
}
