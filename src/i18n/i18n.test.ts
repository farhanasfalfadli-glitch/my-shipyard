import { describe, expect, it } from 'vitest';
import en from './en.json';
import id from './id.json';
import { formatMoney, isLang, t } from './index';

describe('t()', () => {
  it('mengganti parameter dan memakai kamus bahasa yang dipilih', () => {
    expect(t('id', 'title.newGame')).toBe('Game Baru');
    expect(t('en', 'title.newGame')).toBe('New Game');
    expect(t('en', 'title.startingCapital', { amount: 'X', city: 'Batam' })).toBe(
      'Starting capital X · First yard in Batam',
    );
  });

  it('membiarkan placeholder yang tidak diberi nilai', () => {
    expect(t('en', 'title.startingCapital', { amount: 'X' })).toContain('{city}');
  });

  it('kamus id dan en punya kunci yang sama persis', () => {
    expect(Object.keys(en).sort()).toEqual(Object.keys(id).sort());
  });
});

describe('formatMoney()', () => {
  it('memformat jutaan sesuai bahasa', () => {
    expect(formatMoney('id', 12_500_000)).toBe('USD 12,5 jt');
    expect(formatMoney('en', 12_500_000)).toBe('USD 12.5M');
    expect(formatMoney('id', 20_000_000)).toBe('USD 20 jt');
  });

  it('memformat miliar, ribuan, angka kecil, dan negatif', () => {
    expect(formatMoney('en', 1_200_000_000)).toBe('USD 1.2B');
    expect(formatMoney('id', 1_200_000_000)).toBe('USD 1,2 M');
    expect(formatMoney('en', 4_500)).toBe('USD 4.5K');
    expect(formatMoney('en', 300)).toBe('USD 300');
    expect(formatMoney('id', -2_000_000)).toBe('-USD 2 jt');
  });
});

describe('isLang()', () => {
  it('hanya menerima kode bahasa yang didukung', () => {
    expect(isLang('id')).toBe(true);
    expect(isLang('en')).toBe(true);
    expect(isLang('fr')).toBe(false);
    expect(isLang(null)).toBe(false);
  });
});
