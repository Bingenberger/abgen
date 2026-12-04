import { readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import {
  buildWordLists,
  wordListInfo,
  type RawWordList,
  type WordList,
  type WordListInfo,
} from './build.js';

/**
 * Eingebaute Wortlisten der Werkstatt (Dezember 2026): amtliche Grundwortschatz-Listen der
 * Länder (je eine JSON-Datei, erzeugt mit `scripts/wordlists/`) und der allgemeine
 * abgen-Wortschatz aus dem Testkorpus. Dieser Einstieg liest Dateien (Server); die
 * HTML-Fassung bettet die Daten ein und nutzt `build.ts` direkt.
 */

export * from './build.js';

const here = (name: string) => fileURLToPath(new URL(name, import.meta.url));

let cache: Map<string, WordList> | null = null;

function load(): Map<string, WordList> {
  cache ??= buildWordLists(
    readdirSync(here('./'))
      .filter((name) => name.endsWith('.json'))
      .map((name) => JSON.parse(readFileSync(here(`./${name}`), 'utf8')) as RawWordList),
    readFileSync(here('../corpus/grundwortschatz.txt'), 'utf8'),
  );
  return cache;
}

/** Alle eingebauten Listen ohne Wörter; Länder alphabetisch, zuletzt `abgen`. */
export function builtInWordLists(): WordListInfo[] {
  return [...load().values()].map(wordListInfo);
}

export function builtInWordList(id: string): WordList | undefined {
  return load().get(id);
}
