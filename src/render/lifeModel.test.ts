import { produce } from 'immer';
import { describe, expect, it } from 'vitest';
import { createNewGame } from '../engine';
import {
  DAY_NIGHT_SECONDS,
  lifeTargets,
  MAX_VEHICLES,
  MAX_WORKERS,
  glowLevel,
  nightLevel,
  nightTint,
  WORKERS_PER_SPRITE,
} from './lifeModel';

describe('hidup di peta', () => {
  it('jumlah pekerja di peta mengikuti tenaga kerja, dibatasi', () => {
    const s = createNewGame(1, 'A');
    const people = s.workforce.reduce((sum, g) => sum + g.count, 0);
    expect(lifeTargets(s, 'batam').workers).toBe(Math.ceil(people / WORKERS_PER_SPRITE));
    const huge = produce(s, (d) => {
      for (const g of d.workforce) g.count = 10_000;
    });
    expect(lifeTargets(huge, 'batam').workers).toBe(MAX_WORKERS);
    expect(lifeTargets(huge, 'batam').vehicles).toBeLessThanOrEqual(MAX_VEHICLES);
    expect(MAX_WORKERS + MAX_VEHICLES).toBe(500);
  });

  it('siklus siang-malam: siang terang, tengah siklus paling gelap', () => {
    expect(nightLevel(0)).toBe(0);
    expect(nightLevel(DAY_NIGHT_SECONDS / 2)).toBeCloseTo(1);
    expect(nightLevel(DAY_NIGHT_SECONDS / 4)).toBeCloseTo(0);
    expect(nightLevel(DAY_NIGHT_SECONDS)).toBeCloseTo(0);
  });

  it('malam menggelapkan adegan kebiruan; lampu menyala mulai senja', () => {
    expect(nightTint(0)).toBe(0xffffff);
    const t = nightTint(1);
    const r = (t >> 16) & 255;
    const b = t & 255;
    expect(r).toBeLessThan(120);
    expect(b).toBeGreaterThan(r);
    expect(glowLevel(0)).toBe(0);
    expect(glowLevel(0.2)).toBe(0);
    expect(glowLevel(1)).toBe(1);
  });
});
