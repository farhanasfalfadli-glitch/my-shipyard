import { produce } from 'immer';
import {
  EVENT_AUTO_RESOLVE_DAYS,
  EVENT_DAILY_CHANCE,
  EVENT_GRACE_DAYS,
  EVENTS,
  type EventData,
  type EventEffect,
} from '../data/events';
import { STEEL_BASE_PRICE_USD, STEEL_MAX_FACTOR, STEEL_MIN_FACTOR } from '../data/market';
import { DEFAULT_MORALE, ROLES } from '../data/roles';
import { departmentValue } from './departments';
import { postTransaction } from './finance';
import { addLog } from './log';
import { changeReputation } from './reputation';
import { chance, pickWeighted } from './rng';
import { createLoyalTender } from './tender';
import { weatherFactor } from './locations';
import type { GameState } from './types';
import { averageMorale, startStrike, stopBerth } from './workforce';

export function eventById(id: string): EventData | undefined {
  return EVENTS.find((e) => e.id === id);
}

export function isEventEligible(state: GameState, event: EventData): boolean {
  if ((state.eventCooldowns[event.id] ?? 0) > state.day) return false;
  const c = event.condition;
  const active = state.projects.filter((p) => p.status === 'active');
  if (c.minDay !== undefined && state.day < c.minDay) return false;
  if (c.activeProject && active.length === 0) return false;
  if (c.berthInUse && !active.some((p) => p.berthId !== null)) return false;
  if (c.maxMorale !== undefined && averageMorale(state) >= c.maxMorale) return false;
  if (c.minCash !== undefined && state.company.cash < c.minCash) return false;
  if (c.minRelation !== undefined) {
    const best = Math.max(0, ...Object.values(state.ownerRelations));
    if (best < c.minRelation) return false;
  }
  if (c.safeDays !== undefined && state.day - (state.lastAccidentDay ?? 0) < c.safeDays)
    return false;
  return true;
}

function eventWeight(state: GameState, event: EventData): number {
  return (
    event.weight *
    (event.maintenanceRisk ? departmentValue(state, 'maintenance') : 1) *
    (event.weather ? weatherFactor(state) : 1)
  );
}

function applyEffect(draft: GameState, effect: EventEffect, source: string): void {
  switch (effect.type) {
    case 'cash':
      postTransaction(draft, 'event', effect.usd);
      return;
    case 'cashPerWorker': {
      const workers = draft.workforce.reduce((n, g) => n + g.count, 0);
      postTransaction(draft, 'event', effect.usd * workers);
      return;
    }
    case 'reputation':
      changeReputation(draft, effect.region, effect.delta);
      return;
    case 'morale':
      for (const g of draft.workforce)
        g.morale = Math.min(100, Math.max(0, g.morale + effect.delta));
      return;
    case 'steelPrice': {
      const min = STEEL_BASE_PRICE_USD * STEEL_MIN_FACTOR;
      const max = STEEL_BASE_PRICE_USD * STEEL_MAX_FACTOR;
      draft.market.steelPrice = Math.round(
        Math.min(max, Math.max(min, draft.market.steelPrice * effect.factor)),
      );
      return;
    }
    case 'modifier':
      draft.modifiers.push({
        key: effect.key,
        factor: effect.factor,
        daysLeft: effect.days,
        source,
      });
      return;
    case 'berthDown':
      stopBerth(draft, effect.days);
      return;
    case 'strike':
      startStrike(draft, effect.days);
      return;
    case 'loyalTender':
      createLoyalTender(draft);
      return;
    case 'workers': {
      const hq = draft.locations[0];
      const group = draft.workforce.find((g) => g.role === effect.role && g.locationId === hq);
      if (group) group.count += effect.count;
      else if (hq)
        draft.workforce.push({
          locationId: hq,
          role: effect.role,
          count: effect.count,
          skill: ROLES[effect.role].defaultSkill,
          morale: DEFAULT_MORALE,
          training: 0,
        });
      return;
    }
    case 'inventory':
      draft.inventory[effect.material] += effect.quantity;
      return;
    case 'inventoryLoss':
      draft.inventory[effect.material] *= 1 - effect.fraction;
      return;
  }
}

/** Terapkan pilihan untuk event yang menunggu. Memutasi draft. */
export function resolveEvent(draft: GameState, optionIndex: number): void {
  const pending = draft.pendingEvent;
  const event = pending ? eventById(pending.id) : undefined;
  if (!event) {
    draft.pendingEvent = null;
    return;
  }
  const effects = event.options[optionIndex] ?? [];
  for (const effect of effects) applyEffect(draft, effect, event.id);
  draft.pendingEvent = null;
  addLog(draft, 'eventResolved', { event: event.id, option: optionIndex + 1 });
}

export function answerEvent(state: GameState, optionIndex: number): GameState {
  const event = state.pendingEvent ? eventById(state.pendingEvent.id) : undefined;
  if (!event || !Number.isInteger(optionIndex) || !event.options[optionIndex]) return state;
  return produce(state, (draft) => {
    resolveEvent(draft, optionIndex);
  });
}

/** Harian: event acak (maks. satu menunggu), atau jawab otomatis event yang terlalu lama diabaikan. */
export function rollEvents(draft: GameState): void {
  const pending = draft.pendingEvent;
  if (pending) {
    if (draft.day - pending.day >= EVENT_AUTO_RESOLVE_DAYS) {
      const event = eventById(pending.id);
      resolveEvent(draft, Math.max(0, (event?.options.length ?? 1) - 1));
    }
    return;
  }
  if (draft.day < EVENT_GRACE_DAYS || !chance(draft.rng, EVENT_DAILY_CHANCE)) return;
  const eligible = EVENTS.filter((e) => isEventEligible(draft, e));
  if (eligible.length === 0) return;
  const event = pickWeighted(draft.rng, eligible, (e) => eventWeight(draft, e));
  draft.pendingEvent = { id: event.id, day: draft.day };
  draft.eventCooldowns[event.id] = draft.day + event.cooldownDays;
  addLog(draft, 'eventOccurred', { event: event.id }, true);
}

/** Pengali sementara berkurang satu hari; yang habis dibuang. */
export function tickModifiers(draft: GameState): void {
  for (const m of draft.modifiers) m.daysLeft -= 1;
  draft.modifiers = draft.modifiers.filter((m) => m.daysLeft > 0);
}
