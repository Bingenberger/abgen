/**
 * Mitgelieferte Daten der HTML-Fassung, beim Build in die Datei eingebettet: Wortlisten,
 * Texte, Schriften (nur woff2) mit Lizenzen und die Wörterbücher der Rechtschreibprüfung.
 * Aufbereitet mit denselben Funktionen wie im Server (`@abgen/text`).
 */
import type { FontId, Locale } from '@abgen/model';
import {
  buildWordLists,
  findTexts,
  textFacets,
  wordListInfo,
  type LibraryText,
  type RawWordList,
  type WordList,
} from '@abgen/text';
import type { Backend } from '../types.js';

const rawLists = import.meta.glob<RawWordList>(
  '../../../../../packages/text/src/wordlists/*.json',
  {
    eager: true,
    import: 'default',
  },
);
const grundwortschatz = import.meta.glob<string>(
  '../../../../../packages/text/src/corpus/grundwortschatz.txt',
  { eager: true, query: '?raw', import: 'default' },
);
const textFiles = import.meta.glob<LibraryText[]>('../../../../../packages/text/src/texts/*.json', {
  eager: true,
  import: 'default',
});
const fontFiles = import.meta.glob<string>('../../../../../assets/fonts/*/*.woff2', {
  eager: true,
  query: '?inline',
  import: 'default',
});
const licenseFiles = import.meta.glob<string>('../../../../../assets/fonts/*/*.txt', {
  eager: true,
  query: '?raw',
  import: 'default',
});
const dictionaryFiles = import.meta.glob<string>(
  '../../../../../assets/dictionaries/*/index.{aff,dic}',
  { eager: true, query: '?raw', import: 'default' },
);

/** Schlüssel der Glob-Ergebnisse auf „Ordner/Datei“ kürzen. */
function byTail(files: Record<string, string>, depth: number): Map<string, string> {
  return new Map(
    Object.entries(files).map(([path, value]) => [path.split('/').slice(-depth).join('/'), value]),
  );
}

const fonts = byTail(fontFiles, 2);
const licenses = byTail(licenseFiles, 2);
const dictionaries = byTail(dictionaryFiles, 2);

let lists: Map<string, WordList> | null = null;
const wordLists = () =>
  (lists ??= buildWordLists(Object.values(rawLists), Object.values(grundwortschatz)[0] ?? ''));

const texts: LibraryText[] = Object.keys(textFiles)
  .sort()
  .flatMap((path) => textFiles[path]!);
const facets = textFacets(texts);

/** woff2 als `data:`-Adresse (Vite liefert sie so); Text als `data:text/plain`. */
function fontUrl(fontId: FontId, file: string): string {
  const key = `${fontId}/${file}`;
  const font = fonts.get(key);
  if (font) return font.replace(/^data:[^;,]*/, 'data:font/woff2');
  const license = licenses.get(key);
  return license === undefined
    ? ''
    : `data:text/plain;charset=utf-8,${encodeURIComponent(license)}`;
}

export const builtins = {
  wordLists: {
    list: async () => [...wordLists().values()].map(wordListInfo),
    get: async (id: string) => {
      const list = wordLists().get(id);
      if (!list) throw new Error('Diese Wortliste gibt es nicht.');
      return list;
    },
  },
  texts: async (filter) => ({ texts: findTexts(filter, texts), facets }),
  fontUrl,
  dictionaryFiles: async (locale: Locale) => {
    const aff = dictionaries.get(`${locale}/index.aff`);
    const dic = dictionaries.get(`${locale}/index.dic`);
    return aff && dic ? { aff, dic } : null;
  },
} satisfies Pick<Backend, 'wordLists' | 'texts' | 'fontUrl' | 'dictionaryFiles'>;
