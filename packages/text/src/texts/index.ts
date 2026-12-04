import { readdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import type { LibraryText } from './catalog.js';

/**
 * Textbibliothek aus den JSON-Dateien dieses Ordners (Server). Filter und Facetten stehen in
 * `catalog.ts` und gelten auch in der HTML-Fassung.
 */
export * from './catalog.js';

const cache = new Map<string, LibraryText[]>();

/** Alle Texte der Bibliothek (einmal gelesen). */
export function libraryTexts(dir = fileURLToPath(new URL('./', import.meta.url))): LibraryText[] {
  const known = cache.get(dir);
  if (known) return known;
  const texts = readdirSync(dir)
    .filter((name) => name.endsWith('.json'))
    .sort()
    .flatMap((name) => JSON.parse(readFileSync(`${dir}/${name}`, 'utf8')) as LibraryText[]);
  cache.set(dir, texts);
  return texts;
}
