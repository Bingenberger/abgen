/**
 * Grundlagen für die Sprachwerkzeuge (Phase 5). Die Silbenregeln selbst
 * entstehen dort; hier liegen nur die Bausteine, die alle Werkzeuge brauchen.
 */

/** Trennzeichen, mit dem Silben im persönlichen Wörterbuch notiert werden. */
export const SYLLABLE_SEPARATOR = '=';

export const VOWELS = 'aeiouäöüAEIOUÄÖÜ';
export const UMLAUTS = 'äöüÄÖÜ';

export function isVowel(char: string): boolean {
  return VOWELS.includes(char);
}

/** Buchstaben eines Wortes, Mehrbyte-Zeichen bleiben zusammen. */
export function letters(word: string): string[] {
  return [...word];
}

/** Vergleichsform für Wörterbuch-Zugriffe: Kleinschreibung, ohne Trennzeichen. */
export function lookupKey(word: string): string {
  return word.replaceAll(SYLLABLE_SEPARATOR, '').toLocaleLowerCase('de-DE');
}

/**
 * Silben aus einer Wörterbuch-Angabe wie „A=mei=se“.
 * Gibt `null` zurück, wenn die Angabe nicht zum Wort passt.
 */
export function syllablesFromOverride(word: string, override: string): string[] | null {
  const parts = override.split(SYLLABLE_SEPARATOR).filter((part) => part.length > 0);
  if (parts.length === 0) return null;
  if (lookupKey(parts.join('')) !== lookupKey(word)) return null;
  return parts;
}

/**
 * Nachschlagen in den Dokument-Überschreibungen (Anhang A.5:
 * `syllableOverrides` → persönliches Wörterbuch → Regelschicht).
 */
export function lookupSyllables(
  word: string,
  overrides: Record<string, string>,
  personal: Record<string, string> = {},
): string[] | null {
  const key = lookupKey(word);
  for (const source of [overrides, personal]) {
    for (const [entry, value] of Object.entries(source)) {
      if (lookupKey(entry) === key) {
        const syllables = syllablesFromOverride(word, value);
        if (syllables) return syllables;
      }
    }
  }
  return null;
}

/** Wörter eines Textes mit ihrer Position – Basis aller Text-Effekte. */
export interface WordSpan {
  word: string;
  from: number;
  to: number;
}

export function words(text: string): WordSpan[] {
  const out: WordSpan[] = [];
  const pattern = /[\p{L}\p{M}'’-]+/gu;
  for (const match of text.matchAll(pattern)) {
    out.push({ word: match[0], from: match.index, to: match.index + match[0].length });
  }
  return out;
}
