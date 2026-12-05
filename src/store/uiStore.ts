import { create } from 'zustand';
import type { CoverageType, FacilityKind, GameEvent, LocationId } from '../engine';

/** Alat aktif di layar Galangan. */
export type Tool =
  | { mode: 'select' }
  | { mode: 'build'; kind: FacilityKind; rotated: boolean }
  | { mode: 'move'; facilityId: string; rotated: boolean }
  | { mode: 'road' }
  | { mode: 'land' }
  | { mode: 'bulldoze' };

export interface Toast {
  id: number;
  event: GameEvent;
}

export type Dialog = 'save' | 'load' | null;

interface UiState {
  tool: Tool;
  /** Lokasi galangan yang sedang dilihat (null = kantor pusat). */
  location: LocationId | null;
  setLocation: (location: LocationId | null) => void;
  dialog: Dialog;
  /** Modal kemenangan sudah ditutup pada sesi ini. */
  victorySeen: boolean;
  setVictorySeen: (seen: boolean) => void;
  setDialog: (dialog: Dialog) => void;
  overlay: CoverageType | null;
  selectedFacilityId: string | null;
  toasts: Toast[];
  setTool: (tool: Tool) => void;
  rotate: () => void;
  setOverlay: (overlay: CoverageType | null) => void;
  select: (facilityId: string | null) => void;
  pushToasts: (events: GameEvent[]) => void;
  dismissToast: (id: number) => void;
  reset: () => void;
}

let toastSeq = 0;
const MAX_TOASTS = 4;

/** State tampilan saja (tidak disimpan di save). */
export const useUi = create<UiState>()((set) => ({
  tool: { mode: 'select' },
  location: null,
  victorySeen: false,
  setVictorySeen: (victorySeen) => {
    set({ victorySeen });
  },
  setLocation: (location) => {
    set({ location, selectedFacilityId: null, tool: { mode: 'select' } });
  },
  dialog: null,
  setDialog: (dialog) => {
    set({ dialog });
  },
  overlay: null,
  selectedFacilityId: null,
  toasts: [],
  setTool: (tool) => {
    set({ tool });
  },
  rotate: () => {
    set((s) =>
      s.tool.mode === 'build' || s.tool.mode === 'move'
        ? { tool: { ...s.tool, rotated: !s.tool.rotated } }
        : s,
    );
  },
  setOverlay: (overlay) => {
    set({ overlay });
  },
  select: (selectedFacilityId) => {
    set({ selectedFacilityId });
  },
  pushToasts: (events) => {
    set((s) => ({
      toasts: [...s.toasts, ...events.map((event) => ({ id: ++toastSeq, event }))].slice(
        -MAX_TOASTS,
      ),
    }));
  },
  dismissToast: (id) => {
    set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) }));
  },
  reset: () => {
    set({
      tool: { mode: 'select' },
      location: null,
      victorySeen: false,
      dialog: null,
      overlay: null,
      selectedFacilityId: null,
      toasts: [],
    });
  },
}));
