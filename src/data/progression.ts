import type { FacilityKind } from '../engine/types';

/** Level galangan 1–20 (brief §3.1). XP total untuk mencapai level L = BASE × (L − 1)^EXPONENT. */
export const MAX_SHIPYARD_LEVEL = 20;
export const XP_CURVE_BASE = 300;
export const XP_CURVE_EXPONENT = 1.8;

/** XP saat kapal/repair diserahkan: per USD 1 juta nilai kontrak. */
export const XP_PER_MILLION_CONTRACT = 100;
/** Bonus XP relatif untuk penyerahan tepat waktu. */
export const XP_ON_TIME_BONUS = 0.25;
/** XP minimum per penyerahan (repair kecil tetap terasa). */
export const XP_DELIVERY_MIN = 50;
/** XP per tahap New Building selesai. */
export const XP_STAGE = 15;

/** Level galangan yang membuka gedung (default 1). */
export const FACILITY_UNLOCK_LEVEL: Partial<Record<FacilityKind, number>> = {
  slipwayM: 2,
  pipeShop: 2,
  qcLab: 2,
  hrdOffice: 2,
  fence: 2,
  flagpole: 2,
  electricalShop: 3,
  paintShop: 3,
  financeOffice: 3,
  signboard: 3,
  drydockM: 4,
  machineShop: 4,
  legalOffice: 4,
  crane200: 5,
  serverRoom: 5,
  rndCenter: 5,
  anchorStatue: 5,
  drydockL: 6,
  fountain: 8,
  drydockXL: 10,
};
