import { afterEach, describe, expect, it, vi } from 'vitest';
import { dailyCosts } from '../engine';
import { startClock } from './clock';
import { createGameStore } from './gameStore';

describe('gameStore', () => {
  it('game baru dimulai dalam keadaan pause di hari 0', () => {
    const store = createGameStore();
    store.getState().newGame(1, 'Uji');
    expect(store.getState().game?.day).toBe(0);
    expect(store.getState().speed).toBe(0);
  });

  it('step memajukan satu hari dan mengurangi kas', () => {
    const store = createGameStore();
    store.getState().newGame(1, 'Uji');
    const before = store.getState().game;
    if (!before) throw new Error('game kosong');
    store.getState().step();
    expect(store.getState().game?.day).toBe(1);
    expect(store.getState().game?.company.cash).toBe(
      before.company.cash - dailyCosts(before).total,
    );
  });

  it('togglePause bergantian antara pause dan kecepatan terakhir', () => {
    const store = createGameStore();
    store.getState().newGame(1, 'Uji');
    store.getState().setSpeed(3);
    store.getState().togglePause();
    expect(store.getState().speed).toBe(0);
    store.getState().togglePause();
    expect(store.getState().speed).toBe(3);
  });

  it('setSpeed diabaikan saat belum ada game', () => {
    const store = createGameStore();
    store.getState().setSpeed(10);
    expect(store.getState().speed).toBe(0);
  });

  it('auto-pause saat event penting (kas menipis)', () => {
    const store = createGameStore();
    store.getState().newGame(1, 'Uji');
    const game = store.getState().game;
    if (!game) throw new Error('game kosong');
    const cash = dailyCosts(game).total * 31;
    store.setState({ game: { ...game, company: { ...game.company, cash } } });
    store.getState().setSpeed(10);
    for (let i = 0; i < 5; i++) store.getState().step();
    expect(store.getState().speed).toBe(0);
  });

  it('dispatch menerapkan aksi pemain', () => {
    const store = createGameStore();
    store.getState().newGame(1, 'Uji');
    store.getState().dispatch({ type: 'renameCompany', name: 'Baru' });
    expect(store.getState().game?.company.name).toBe('Baru');
  });
});

describe('clock', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it('menjalankan tick sesuai kecepatan dan berhenti saat pause', () => {
    vi.useFakeTimers();
    const store = createGameStore();
    store.getState().newGame(1, 'Uji');
    const stop = startClock(store);

    vi.advanceTimersByTime(2000);
    expect(store.getState().game?.day).toBe(0); // pause

    store.getState().setSpeed(1);
    vi.advanceTimersByTime(3000);
    expect(store.getState().game?.day).toBe(3);

    store.getState().setSpeed(10);
    vi.advanceTimersByTime(1000);
    expect(store.getState().game?.day).toBe(13);

    stop();
    vi.advanceTimersByTime(5000);
    expect(store.getState().game?.day).toBe(13);
  });
});
