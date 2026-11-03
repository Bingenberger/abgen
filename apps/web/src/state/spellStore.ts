import { create } from 'zustand';
import type { Locale } from '@abgen/model';
import { speller, type Speller } from '../text/spellcheck.js';

export interface SpellState {
  checker: Speller | null;
  locale: Locale | null;
  loading: boolean;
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
  personal: new Set<string>(),

  load: async (locale) => {
    if (get().locale === locale || get().loading) return;
    set({ loading: true });
    const checker = await speller(locale);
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
      await fetch('/api/dictionary', {
        method: 'PUT',
        headers: { 'X-Abgen-Request': '1', 'Content-Type': 'application/json' },
        credentials: 'same-origin',
        body: JSON.stringify({ spelling: [...next] }),
      });
    } catch {
      // Ohne Server bleibt das Wort für diese Sitzung bestehen.
    }
  },
}));

/** Persönliches Wörterbuch vom Server holen. */
export async function loadPersonalDictionary(): Promise<void> {
  try {
    const response = await fetch('/api/dictionary', { credentials: 'same-origin' });
    if (!response.ok) return;
    const body = (await response.json()) as { dictionary: { spelling?: string[] } };
    useSpellStore.getState().setPersonal(body.dictionary.spelling ?? []);
  } catch {
    // Ohne Verbindung arbeitet die Prüfung nur mit dem Wörterbuch.
  }
}
