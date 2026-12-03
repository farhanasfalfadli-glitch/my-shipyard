import type { LocationId, Material, Region } from '../engine/types';

/** Angka ekonomi awal (brief §2, §3.10). Semua uang dalam USD bilangan bulat. */
export const STARTING_CASH_USD = 20_000_000;
export const STARTING_LOCATION: LocationId = 'batam';
export const DEFAULT_COMPANY_NAME = 'Nusantara Shipyard';
export const COMPANY_NAME_MAX_LENGTH = 40;

export const STARTING_REPUTATION: Record<Region, number> = { asia: 30, europe: 10, americas: 10 };

/** Stok awal di gudang: cukup untuk awal tugboat pertama, sisanya harus dipesan. */
export const STARTING_INVENTORY: Record<Material, number> = {
  steel: 300,
  machinery: 0,
  electronics: 0,
  paint: 10,
};

export const STARTING_SHIPYARD_LEVEL = 1;

/** Peringatan merah saat kas tersisa < N hari biaya (brief §5). */
export const CASH_WARNING_DAYS = 30;
/** Peringatan kuning saat kas tersisa < N hari biaya. */
export const CASH_CAUTION_DAYS = 90;
