import { syllables } from './syllables.js';

/**
 * Filter der Wortlisten-Werkstatt (Dezember 2026). Rein und ohne Dateizugriff,
 * damit er auch im Browser läuft. Groß/klein spielt keine Rolle.
 */

export interface WordEntry {
  word: string;
  /** Sprechsilben in `=`-Schreibweise („Ta=sche“), falls die Liste sie kennt. */
  syllables?: string;
  /** Kennzeichen der Quelle, z. B. `merk`, `k12`. */
  tags?: string[];
}

export interface WordListFilter {
  /** Jede Angabe kommt vor („e, i“ oder „sch ie“). */
  containsAll?: string | undefined;
  /** Mindestens eine Angabe kommt vor. */
  containsAny?: string | undefined;
  /** Keine Angabe kommt vor. */
  containsNone?: string | undefined;
  /** Jeder Buchstabe des Wortes ist durch die Angaben abgedeckt („m a l sch“). */
  onlyLetters?: string | undefined;
  startsWith?: string | undefined;
  endsWith?: string | undefined;
  syllablesMin?: number | undefined;
  syllablesMax?: number | undefined;
  lengthMin?: number | undefined;
  lengthMax?: number | undefined;
  /** Nomen, erkannt an der Großschreibung. */
  nouns?: 'only' | 'none' | undefined;
  /** Alle angegebenen Kennzeichen müssen vorkommen. */
  tags?: string[] | undefined;
}

const lower = (value: string) => value.toLocaleLowerCase('de-DE');

/** Angaben eines Filterfelds: durch Komma oder Leerzeichen getrennt, klein. */
export function parseUnits(input: string | undefined): string[] {
  return (input ?? '')
    .split(/[\s,;]+/u)
    .map((unit) => lower(unit.trim()))
    .filter(Boolean);
}

/** Nur die Buchstaben eines Wortes, klein. */
function letters(word: string): string {
  return lower(word).replace(/[^\p{L}]/gu, '');
}

/** Lässt sich `text` vollständig aus den Einheiten zusammensetzen? */
function coveredBy(text: string, units: readonly string[]): boolean {
  const memo = new Map<number, boolean>();
  const from = (index: number): boolean => {
    if (index === text.length) return true;
    const known = memo.get(index);
    if (known !== undefined) return known;
    const ok = units.some((unit) => text.startsWith(unit, index) && from(index + unit.length));
    memo.set(index, ok);
    return ok;
  };
  return from(0);
}

function syllableCount(entry: WordEntry): number {
  return entry.syllables ? entry.syllables.split('=').length : syllables(entry.word).length;
}

function isNoun(word: string): boolean {
  const first = [...word.trim()][0] ?? '';
  return first !== lower(first);
}

export function filterWords(entries: readonly WordEntry[], filter: WordListFilter): WordEntry[] {
  const all = parseUnits(filter.containsAll);
  const any = parseUnits(filter.containsAny);
  const none = parseUnits(filter.containsNone);
  const only = parseUnits(filter.onlyLetters).sort((a, b) => b.length - a.length);
  const starts = lower(filter.startsWith?.trim() ?? '');
  const ends = lower(filter.endsWith?.trim() ?? '');
  const tags = filter.tags ?? [];

  return entries
    .filter((entry) => {
      const text = lower(entry.word);
      const plain = letters(entry.word);
      if (!all.every((unit) => text.includes(unit))) return false;
      if (any.length && !any.some((unit) => text.includes(unit))) return false;
      if (none.some((unit) => text.includes(unit))) return false;
      if (only.length && !coveredBy(plain, only)) return false;
      if (starts && !text.startsWith(starts)) return false;
      if (ends && !text.endsWith(ends)) return false;
      const length = [...plain].length;
      if (filter.lengthMin !== undefined && length < filter.lengthMin) return false;
      if (filter.lengthMax !== undefined && length > filter.lengthMax) return false;
      if (filter.nouns === 'only' && !isNoun(entry.word)) return false;
      if (filter.nouns === 'none' && isNoun(entry.word)) return false;
      if (tags.length && !tags.every((tag) => entry.tags?.includes(tag))) return false;
      if (filter.syllablesMin !== undefined || filter.syllablesMax !== undefined) {
        const count = syllableCount(entry);
        if (filter.syllablesMin !== undefined && count < filter.syllablesMin) return false;
        if (filter.syllablesMax !== undefined && count > filter.syllablesMax) return false;
      }
      return true;
    })
    .sort((a, b) => a.word.localeCompare(b.word, 'de'));
}
