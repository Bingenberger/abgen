import { create } from 'zustand';

export type SelectMode = 'replace' | 'toggle' | 'add';

export interface SelectionState {
  /** Angezeigte und bearbeitete Seite. */
  pageIndex: number;
  ids: string[];
  /** Zähler für das Durchwandern überlappender Felder mit Tab. */
  cycleIndex: number;
  select(ids: readonly string[], mode?: SelectMode): void;
  toggle(id: string): void;
  clear(): void;
  setPage(index: number): void;
  isSelected(id: string): boolean;
  /** Nächstes Feld unter dem Zeiger (Tab bei Überlappung). */
  cycle(candidates: readonly string[]): void;
}

export const useSelectionStore = create<SelectionState>((set, get) => ({
  pageIndex: 0,
  ids: [],
  cycleIndex: 0,

  select: (ids, mode = 'replace') =>
    set((state) => {
      if (mode === 'replace') return { ids: [...ids], cycleIndex: 0 };
      if (mode === 'add') return { ids: [...new Set([...state.ids, ...ids])] };
      const current = new Set(state.ids);
      for (const id of ids) {
        if (current.has(id)) current.delete(id);
        else current.add(id);
      }
      return { ids: [...current] };
    }),

  toggle: (id) => get().select([id], 'toggle'),
  clear: () => set({ ids: [], cycleIndex: 0 }),
  setPage: (index) => set({ pageIndex: index, ids: [], cycleIndex: 0 }),
  isSelected: (id) => get().ids.includes(id),

  cycle: (candidates) =>
    set((state) => {
      if (candidates.length === 0) return state;
      const current = state.ids[0];
      const position = current ? candidates.indexOf(current) : -1;
      const next = candidates[(position + 1) % candidates.length]!;
      return { ids: [next], cycleIndex: position + 1 };
    }),
}));
