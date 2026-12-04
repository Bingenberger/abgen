import type { WordEntry } from '../wordFilter.js';

/**
 * Eingebaute Wortlisten aufbereiten – ohne Dateizugriff, damit Server und HTML-Fassung
 * dieselbe Aufbereitung nutzen. Den Rohinhalt liefern `index.ts` (Server, liest Dateien)
 * oder der Build der HTML-Fassung (eingebettet).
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

/** Eine Länderliste, wie sie als JSON-Datei vorliegt. */
export type RawWordList = Omit<WordList, 'count'>;

function general(grundwortschatz: string): WordList {
  const words = grundwortschatz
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

/** Alle Listen: Länder alphabetisch, zuletzt der allgemeine abgen-Wortschatz. */
export function buildWordLists(
  raw: readonly RawWordList[],
  grundwortschatz: string,
): Map<string, WordList> {
  const lists = raw
    .map((list) => {
      // Nur Kennzeichen anbieten, die in der Liste vorkommen.
      const used = new Set(list.words.flatMap((entry) => entry.tags ?? []));
      const tags = list.tags.filter((tag) => used.has(tag.id));
      return { ...list, tags, count: list.words.length } as WordList;
    })
    .sort((a, b) => (a.state ?? a.title).localeCompare(b.state ?? b.title, 'de'));
  return new Map([...lists, general(grundwortschatz)].map((list) => [list.id, list]));
}

/** Liste ohne Wörter. */
export function wordListInfo({ words: _words, ...info }: WordList): WordListInfo {
  return info;
}
