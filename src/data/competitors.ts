import type { Region } from '../engine/types';

export interface CompetitorData {
  id: string;
  /** Galangan fiktif. */
  name: string;
  country: string;
  /** Rasio harga tawaran tipikal terhadap acuan (< 1 = agresif). */
  priceFactor: number;
  reputation: Record<Region, number>;
}

export const COMPETITORS: readonly CompetitorData[] = [
  {
    id: 'straitline',
    name: 'Straitline Marine',
    country: 'SG',
    priceFactor: 1.02,
    reputation: { asia: 65, europe: 40, americas: 30 },
  },
  {
    id: 'seogang',
    name: 'Seogang Heavy Marine',
    country: 'KR',
    priceFactor: 1.05,
    reputation: { asia: 70, europe: 60, americas: 50 },
  },
  {
    id: 'deltaCrest',
    name: 'Delta Crest Yards',
    country: 'VN',
    priceFactor: 0.94,
    reputation: { asia: 40, europe: 20, americas: 15 },
  },
  {
    id: 'kaiyo',
    name: 'Kaiyo Zosen',
    country: 'JP',
    priceFactor: 1.08,
    reputation: { asia: 75, europe: 55, americas: 45 },
  },
  {
    id: 'gulfmar',
    name: 'Gulfmar Fabrication',
    country: 'US',
    priceFactor: 1.1,
    reputation: { asia: 15, europe: 35, americas: 70 },
  },
];

export function competitorById(id: string): CompetitorData {
  const competitor = COMPETITORS.find((c) => c.id === id);
  if (!competitor) throw new Error(`Pesaing tidak dikenal: ${id}`);
  return competitor;
}
