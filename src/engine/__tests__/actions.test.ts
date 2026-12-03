import { describe, expect, it } from 'vitest';
import { HIRING_COST_PER_WORKER_USD, ROLES, SEVERANCE_DAYS } from '../../data/roles';
import { applyAction } from '../actions';
import { dailyCosts } from '../finance';
import { createNewGame } from '../newGame';

const welders = (s: ReturnType<typeof createNewGame>) =>
  s.workforce.find((g) => g.role === 'welder')?.count;

describe('applyAction', () => {
  it('hire menambah pekerja, membayar biaya rekrut, dan menaikkan gaji harian', () => {
    const s0 = createNewGame(1, 'A');
    const s1 = applyAction(s0, { type: 'hire', role: 'welder', count: 5 });
    expect(welders(s1)).toBe(25);
    expect(s1.company.cash).toBe(s0.company.cash - 5 * HIRING_COST_PER_WORKER_USD);
    expect(dailyCosts(s1).wages - dailyCosts(s0).wages).toBe(5 * ROLES.welder.dailyWageUsd);
    expect(s1.log.at(-1)?.kind).toBe('hired');
    expect(welders(s0)).toBe(20); // state lama tidak berubah
  });

  it('fire mengurangi pekerja (maks. sebanyak yang ada) dan membayar pesangon', () => {
    const s0 = createNewGame(1, 'A');
    const s1 = applyAction(s0, { type: 'fire', role: 'projectManager', count: 5 });
    expect(s1.workforce.find((g) => g.role === 'projectManager')?.count).toBe(0);
    expect(s1.company.cash).toBe(
      s0.company.cash - ROLES.projectManager.dailyWageUsd * SEVERANCE_DAYS,
    );
  });

  it('aksi tidak valid mengembalikan state yang sama persis', () => {
    const s0 = createNewGame(1, 'A');
    expect(applyAction(s0, { type: 'hire', role: 'welder', count: 0 })).toBe(s0);
    expect(applyAction(s0, { type: 'hire', role: 'welder', count: 2.5 })).toBe(s0);
    expect(applyAction(s0, { type: 'hire', role: 'welder', count: 101 })).toBe(s0);
    const noPm = applyAction(s0, { type: 'fire', role: 'projectManager', count: 1 });
    expect(applyAction(noPm, { type: 'fire', role: 'projectManager', count: 1 })).toBe(noPm);
    expect(applyAction(s0, { type: 'renameCompany', name: ' A ' })).toBe(s0);
  });

  it('renameCompany merapikan nama', () => {
    const s = applyAction(createNewGame(1, 'A'), { type: 'renameCompany', name: '  PT  Baru ' });
    expect(s.company.name).toBe('PT Baru');
  });
});
