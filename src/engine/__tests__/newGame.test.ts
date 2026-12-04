import { describe, expect, it } from 'vitest';
import { DEFAULT_COMPANY_NAME, STARTING_CASH_USD } from '../../data/economy';
import { STEEL_BASE_PRICE_USD } from '../../data/market';
import { STATE_VERSION } from '../constants';
import { createNewGame, sanitizeCompanyName } from '../newGame';

describe('createNewGame', () => {
  it('membuat state awal sesuai brief', () => {
    const s = createNewGame(1, 'Galangan Uji');
    expect(s.version).toBe(STATE_VERSION);
    expect(s.day).toBe(0);
    expect(s.company.name).toBe('Galangan Uji');
    expect(s.company.cash).toBe(STARTING_CASH_USD);
    expect(s.locations).toEqual(['batam']);
    expect(s.facilities.map((f) => f.kind)).toEqual([
      'slipwayS',
      'warehouse',
      'headOffice',
      'substation',
      'compressor',
    ]);
    expect(s.workforce.length).toBe(8);
    expect(s.market.steelPrice).toBe(STEEL_BASE_PRICE_USD);
    expect(s.log[0]?.kind).toBe('gameStarted');
  });

  it('state bisa diserialisasi JSON tanpa kehilangan data', () => {
    const s = createNewGame(99, 'X');
    expect(JSON.parse(JSON.stringify(s))).toEqual(s);
  });
});

describe('sanitizeCompanyName', () => {
  it('merapikan spasi, membatasi panjang, dan memberi nama default', () => {
    expect(sanitizeCompanyName('  PT   Kapal  ')).toBe('PT Kapal');
    expect(sanitizeCompanyName('   ')).toBe(DEFAULT_COMPANY_NAME);
    expect(sanitizeCompanyName('a'.repeat(100)).length).toBe(40);
  });
});
