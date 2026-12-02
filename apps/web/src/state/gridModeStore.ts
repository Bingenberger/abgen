import { create } from 'zustand';

/** Was ein Klick ins Karofeld tut: Zeichen schreiben oder ausmalen. */
export type GridMode = 'write' | 'paint';

export interface GridModeState {
  mode: GridMode;
  /** Schreib-Cursor im ausgewählten Karofeld. */
  cursor: { itemId: string; row: number; col: number } | null;
  setMode(mode: GridMode): void;
  setCursor(cursor: GridModeState['cursor']): void;
}

/** Sitzungszustand (nicht im Dokument): Modus und Cursor des Karofelds. */
export const useGridModeStore = create<GridModeState>((set) => ({
  mode: 'write',
  cursor: null,
  setMode: (mode) => set({ mode, cursor: null }),
  setCursor: (cursor) => set({ cursor }),
}));
