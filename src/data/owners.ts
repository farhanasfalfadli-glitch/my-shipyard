import type { Region } from '../engine/types';

export interface OwnerData {
  id: string;
  /** Perusahaan fiktif. */
  name: string;
  country: string;
  region: Region;
}

export const OWNERS: readonly OwnerData[] = [
  { id: 'samudra', name: 'Samudra Lines', country: 'ID', region: 'asia' },
  { id: 'lumba', name: 'Lumba Ferries', country: 'ID', region: 'asia' },
  { id: 'pacificTern', name: 'Pacific Tern Shipping', country: 'SG', region: 'asia' },
  { id: 'tsubame', name: 'Tsubame Kaiun', country: 'JP', region: 'asia' },
  { id: 'hanRiver', name: 'Han River Tankers', country: 'KR', region: 'asia' },
  { id: 'aegeanBlue', name: 'Aegean Blue Maritime', country: 'GR', region: 'europe' },
  { id: 'fjordlys', name: 'Fjordlys Shipping', country: 'NO', region: 'europe' },
  { id: 'nordwind', name: 'Nordwind Reederei', country: 'DE', region: 'europe' },
  { id: 'bayouTug', name: 'Bayou Tug & Barge', country: 'US', region: 'americas' },
  { id: 'corvina', name: 'Corvina Offshore', country: 'BR', region: 'americas' },
];

/** Pemilik kapal untuk tender pertama yang dijamin (tugboat dari Indonesia). */
export const FIRST_TENDER_OWNER_ID = 'samudra';

export function ownerById(id: string): OwnerData {
  const owner = OWNERS.find((o) => o.id === id);
  if (!owner) throw new Error(`Pemilik kapal tidak dikenal: ${id}`);
  return owner;
}
