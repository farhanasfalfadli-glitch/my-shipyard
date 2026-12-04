/** Slot save manual (brief §4.4) + slot autosave. */
export const SAVE_SLOTS = ['1', '2', '3'] as const;
export const AUTOSAVE_SLOT = 'auto';
export type SaveSlot = (typeof SAVE_SLOTS)[number] | typeof AUTOSAVE_SLOT;
export const ALL_SAVE_SLOTS: readonly SaveSlot[] = [...SAVE_SLOTS, AUTOSAVE_SLOT];
/** Autosave tiap N hari game. */
export const AUTOSAVE_INTERVAL_DAYS = 30;
export const SAVE_STORAGE_PREFIX = 'my-shipyard.save.';
