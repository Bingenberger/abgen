import nspell from 'nspell';
import type { Locale } from '@abgen/model';

/**
 * Rechtschreibprüfung mit Hunspell-Wörterbüchern (igerman98). Die Wörterbücher
 * liegen unter `/dictionaries/<locale>/` und werden erst beim ersten Bedarf
 * geladen (Akzeptanz Phase 2).
 */

export const DICTIONARY_LOCALES: Locale[] = ['de-DE', 'de-AT', 'de-CH'];

export interface Speller {
  locale: Locale;
  correct(word: string): boolean;
  suggest(word: string): string[];
  /** Wort für diese Sitzung ergänzen (persönliches Wörterbuch). */
  add(word: string): void;
}

const loaded = new Map<string, Promise<Speller | null>>();

async function loadDictionary(locale: Locale): Promise<Speller | null> {
  const base = `/dictionaries/${locale}`;
  const [aff, dic] = await Promise.all([
    fetch(`${base}/index.aff`).then((response) => (response.ok ? response.text() : null)),
    fetch(`${base}/index.dic`).then((response) => (response.ok ? response.text() : null)),
  ]);
  if (!aff || !dic) return null;
  const checker = nspell(aff, dic);
  // Vorschläge zu suchen ist teuer (oft über 100 ms je Wort): einmal je Wort.
  const suggestions = new Map<string, string[]>();
  return {
    locale,
    correct: (word) => checker.correct(word),
    suggest: (word) => {
      let found = suggestions.get(word);
      if (!found) {
        found = checker.suggest(word).slice(0, 6);
        suggestions.set(word, found);
      }
      return found;
    },
    add: (word) => {
      checker.add(word);
      suggestions.clear();
    },
  };
}

/** Wörterbuch eines Sprachraums laden; `null`, wenn es keines gibt. */
export function speller(locale: Locale): Promise<Speller | null> {
  const key = DICTIONARY_LOCALES.includes(locale) ? locale : 'de-DE';
  let entry = loaded.get(key);
  if (!entry) {
    entry = loadDictionary(key as Locale).catch(() => null);
    loaded.set(key, entry);
  }
  return entry;
}

/** Wörter eines Textes mit Position – Grundlage für die Markierung. */
export interface WordSpan {
  word: string;
  from: number;
  to: number;
}

const WORD = /[\p{L}\p{M}]+(?:[-'’][\p{L}\p{M}]+)*/gu;

export function words(text: string): WordSpan[] {
  const result: WordSpan[] = [];
  for (const match of text.matchAll(WORD)) {
    result.push({ word: match[0], from: match.index, to: match.index + match[0].length });
  }
  return result;
}

/**
 * Wörter, die weder im Wörterbuch noch im persönlichen Wörterbuch stehen.
 * Zahlen, einzelne Buchstaben und Großschreibung am Satzanfang bleiben außen vor.
 */
export function unknownWords(
  text: string,
  checker: Pick<Speller, 'correct'>,
  personal: ReadonlySet<string> = new Set(),
): WordSpan[] {
  return words(text).filter(({ word }) => {
    if (word.length < 2) return false;
    if (personal.has(word) || personal.has(word.toLocaleLowerCase('de-DE'))) return false;
    if (checker.correct(word)) return false;
    // „Maus“ am Satzanfang: auch die Kleinschreibung gilt als richtig.
    const lower = word.toLocaleLowerCase('de-DE');
    return !checker.correct(lower);
  });
}
