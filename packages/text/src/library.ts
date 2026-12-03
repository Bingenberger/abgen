import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { syllables } from './syllables.js';

/**
 * Wörterbuch aus dem Grundwortschatz (Phase 8.3). Die Lesetexte stehen seit
 * Dezember 2026 in der Textbibliothek (`texts/`).
 */

// ---------------------------------------------------------------------------
// Wörterbuch (Grundwortschatz)
// ---------------------------------------------------------------------------

export interface WordFilter {
  /** Anfangsbuchstabe(n). */
  startsWith?: string | undefined;
  /** Enthaltene Buchstabenfolge. */
  contains?: string | undefined;
  /** Endet auf. */
  endsWith?: string | undefined;
  /** Anzahl der Silben. */
  syllables?: number | undefined;
  /** Höchstens so viele Buchstaben. */
  maxLength?: number | undefined;
  limit?: number | undefined;
}

let corpus: string[] | null = null;

/** Wörter des Grundwortschatzes (aus dem Testkorpus, Phase 5.1). */
export function grundwortschatz(): string[] {
  if (corpus) return corpus;
  const file = fileURLToPath(new URL('./corpus/grundwortschatz.txt', import.meta.url));
  corpus = readFileSync(file, 'utf8')
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => line.length > 0 && !line.startsWith('#'))
    .map((line) => line.replaceAll('=', ''));
  return corpus;
}

/** Wörterbuch mit Buchstabenfiltern (Phase 8.3). */
export function findWords(filter: WordFilter = {}): string[] {
  const lower = (value: string) => value.toLocaleLowerCase('de-DE');
  const out = grundwortschatz().filter((word) => {
    if (filter.startsWith && !lower(word).startsWith(lower(filter.startsWith))) return false;
    if (filter.contains && !lower(word).includes(lower(filter.contains))) return false;
    if (filter.endsWith && !lower(word).endsWith(lower(filter.endsWith))) return false;
    if (filter.maxLength !== undefined && [...word].length > filter.maxLength) return false;
    if (filter.syllables !== undefined && syllables(word).length !== filter.syllables) return false;
    return true;
  });
  return filter.limit ? out.slice(0, filter.limit) : out;
}
