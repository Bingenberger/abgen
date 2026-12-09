import { create } from 'zustand';
import type { Locale } from '@abgen/model';
import { backend } from '../backend/index.js';
import { speller, type Speller } from '../text/spellcheck.js';

export interface SpellState {
  checker: Speller | null;
  locale: Locale | null;
  loading: boolean;
  /** Zählt hoch, wenn das Wörterbuch Ergebnisse nachliefert: dann neu markieren. */
  revision: number;
  /** Eigene Wörter der Lehrkraft. */
  personal: Set<string>;
  /** Wörterbuch für den Sprachraum des Dokuments laden. */
  load(locale: Locale): Promise<void>;
  setPersonal(words: readonly string[]): void;
  addWord(word: string): Promise<void>;
}

/** Rechtschreibprüfung: Wörterbuch und persönliche Wörter (Phase 2). */
export const useSpellStore = create<SpellState>((set, get) => ({
  checker: null,
  locale: null,
  loading: false,
  revision: 0,
  personal: new Set<string>(),

  load: async (locale) => {
    if (get().locale === locale || get().loading) return;
    set({ loading: true });
    const checker = await speller(locale);
    // Die Prüfung läuft im Hintergrund; Ergebnisse kommen nach und nach.
    checker?.onUpdate?.(() => set((state) => ({ revision: state.revision + 1 })));
    set({ checker, locale, loading: false });
  },

  setPersonal: (words) => set({ personal: new Set(words) }),

  addWord: async (word) => {
    const trimmed = word.trim();
    if (!trimmed) return;
    const next = new Set(get().personal);
    next.add(trimmed);
    set({ personal: next });
    get().checker?.add(trimmed);
    try {
      await backend.personalDictionary.save([...next]);
    } catch {
      // Ohne Server bleibt das Wort für diese Sitzung bestehen.
    }
  },
}));

/** Persönliches Wörterbuch vom Server holen. */
export async function loadPersonalDictionary(): Promise<void> {
  try {
    useSpellStore.getState().setPersonal(await backend.personalDictionary.load());
  } catch {
    // Ohne Verbindung arbeitet die Prüfung nur mit dem Wörterbuch.
  }
}
