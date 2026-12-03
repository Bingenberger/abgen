import { readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import type { WordEntry } from '../wordFilter.js';

/**
 * Eingebaute Wortlisten der Werkstatt (Dezember 2026): amtliche Grundwortschatz-Listen der
 * Länder (je eine JSON-Datei, erzeugt mit `scripts/wordlists/`) und der allgemeine
 * abgen-Wortschatz aus dem Testkorpus. Nur für den Server – liest Dateien.
 */

export interface WordListSource {
  publisher: string;
  title: string;
  url: string;
  /** Abrufdatum, YYYY-MM-DD. */
  retrieved: string;
}

export interface WordListTag {
  id: string;
  label: string;
  /** Gruppe für die Anzeige, z. B. „Wortart“, „Rechtschreibung“. */
  group: string;
}

export interface WordListInfo {
  id: string;
  title: string;
  state?: string;
  count: number;
  source?: WordListSource;
  tags: WordListTag[];
}

export interface WordList extends WordListInfo {
  words: WordEntry[];
}

const here = (name: string) => fileURLToPath(new URL(name, import.meta.url));

let cache: Map<string, WordList> | null = null;

function general(): WordList {
  const words = readFileSync(here('../corpus/grundwortschatz.txt'), 'utf8')
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => line.length > 0 && !line.startsWith('#'))
    .map((line): WordEntry => ({ word: line.replaceAll('=', ''), syllables: line }));
  const unique = [...new Map(words.map((entry) => [entry.word, entry])).values()];
  return {
    id: 'abgen',
    title: 'abgen-Wortschatz (allgemein)',
    count: unique.length,
    tags: [],
    words: unique,
  };
}

function load(): Map<string, WordList> {
  if (cache) return cache;
  const lists = readdirSync(here('./'))
    .filter((name) => name.endsWith('.json'))
    .map((name) => {
      const list = JSON.parse(readFileSync(here(`./${name}`), 'utf8')) as Omit<WordList, 'count'>;
      // Nur Kennzeichen anbieten, die in der Liste vorkommen.
      const used = new Set(list.words.flatMap((entry) => entry.tags ?? []));
      const tags = list.tags.filter((tag) => used.has(tag.id));
      return { ...list, tags, count: list.words.length } as WordList;
    })
    .sort((a, b) => (a.state ?? a.title).localeCompare(b.state ?? b.title, 'de'));
  cache = new Map([...lists, general()].map((list) => [list.id, list]));
  return cache;
}

/** Alle eingebauten Listen ohne Wörter; Länder alphabetisch, zuletzt `abgen`. */
export function builtInWordLists(): WordListInfo[] {
  return [...load().values()].map(({ words: _words, ...info }) => info);
}

export function builtInWordList(id: string): WordList | undefined {
  return load().get(id);
}
