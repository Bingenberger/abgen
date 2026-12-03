import { create } from 'zustand';
import type { Asset } from '@abgen/model';
import type { WordListFilter } from '@abgen/text';
import type { FoundImage, ImageSource } from '../../api/assets.js';

/**
 * Zustand der Wortlisten-Werkstatt (Dezember 2026). Lebt, solange der Editor offen ist:
 * Wer den Dialog schließt und wieder öffnet, findet Liste, Filter und Auswahl wieder.
 */

/**
 * Bild zu einem Wort: Treffer einer Sammlung (noch nicht übernommen) und/oder das Asset im
 * Bildlager. Nach der ersten Übernahme ist `asset` gesetzt, damit nichts doppelt kommt.
 */
export interface PictureChoice {
  source: ImageSource;
  image?: FoundImage;
  asset?: Asset;
}

export interface WordListState {
  /** Eingebaute Liste (`nrw`, …) oder eigene Liste (`own:<Name>`). */
  listId: string;
  filter: WordListFilter;
  selected: string[];
  /** Bild je Wort; `null` = gesucht, nichts gefunden. */
  pictures: Record<string, PictureChoice | null>;
  setList(listId: string, words: readonly string[]): void;
  setFilter(patch: Partial<WordListFilter>): void;
  resetFilter(): void;
  toggle(word: string): void;
  selectAll(words: readonly string[]): void;
  clear(): void;
  setPicture(word: string, choice: PictureChoice | null): void;
  reset(): void;
}

const initial = {
  listId: 'nrw',
  filter: {} as WordListFilter,
  selected: [] as string[],
  pictures: {} as Record<string, PictureChoice | null>,
};

export const useWordListStore = create<WordListState>()((set) => ({
  ...initial,
  setList: (listId, words) =>
    set((state) => {
      const available = new Set(words);
      return { listId, selected: state.selected.filter((word) => available.has(word)) };
    }),
  setFilter: (patch) => set((state) => ({ filter: { ...state.filter, ...patch } })),
  resetFilter: () => set({ filter: {} }),
  toggle: (word) =>
    set((state) => ({
      selected: state.selected.includes(word)
        ? state.selected.filter((entry) => entry !== word)
        : [...state.selected, word],
    })),
  selectAll: (words) =>
    set((state) => ({
      selected: [...state.selected, ...words.filter((word) => !state.selected.includes(word))],
    })),
  clear: () => set({ selected: [] }),
  setPicture: (word, choice) =>
    set((state) => ({ pictures: { ...state.pictures, [word]: choice } })),
  reset: () => set({ ...initial, filter: {}, selected: [], pictures: {} }),
}));
