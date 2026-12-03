import { readdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { words as wordSpans } from '../normalize.js';

/**
 * Textbibliothek (Dezember 2026): neu geschriebene Lese-, Abschreib- und Grammatiktexte
 * für Klasse 1–4, je Thema eine JSON-Datei in diesem Ordner. Alle Texte sind eigens für
 * abgen geschrieben (CC0).
 */

export type TextLength = 'kurz' | 'mittel' | 'lang';
export type Grade = 1 | 2 | 3 | 4;

export const TOPICS = [
  { id: 'familie', label: 'Familie' },
  { id: 'freundschaft', label: 'Freundschaft' },
  { id: 'schule', label: 'Schule' },
  { id: 'tiere', label: 'Tiere' },
  { id: 'natur', label: 'Natur & Wald' },
  { id: 'jahreszeiten', label: 'Jahreszeiten & Wetter' },
  { id: 'feste', label: 'Feste & Feiern' },
  { id: 'sport', label: 'Sport & Spiel' },
  { id: 'essen', label: 'Essen & Kochen' },
  { id: 'verkehr', label: 'Verkehr & Unterwegs' },
  { id: 'berufe', label: 'Berufe' },
  { id: 'koerper', label: 'Körper & Gesundheit' },
  { id: 'reisen', label: 'Reisen & Ferien' },
  { id: 'fantasie', label: 'Fantasie & Abenteuer' },
  { id: 'medien', label: 'Medien & Technik' },
] as const;

export const TEXT_TYPES = [
  { id: 'erzaehlung', label: 'Erzählung' },
  { id: 'sachtext', label: 'Sachtext' },
  { id: 'brief', label: 'Brief/Nachricht' },
  { id: 'tagebuch', label: 'Tagebuch' },
  { id: 'anleitung', label: 'Anleitung' },
  { id: 'gedicht', label: 'Gedicht' },
  { id: 'raetsel', label: 'Rätsel' },
] as const;

export const FOCI = [
  { id: 'nomen', label: 'Nomen & Artikel' },
  { id: 'verben', label: 'Verben' },
  { id: 'adjektive', label: 'Adjektive' },
  { id: 'pronomen', label: 'Pronomen' },
  { id: 'praesens', label: 'Präsens' },
  { id: 'praeteritum', label: 'Präteritum' },
  { id: 'perfekt', label: 'Perfekt' },
  { id: 'futur', label: 'Futur' },
  { id: 'woertliche-rede', label: 'Wörtliche Rede' },
  { id: 'satzarten', label: 'Satzarten' },
  { id: 'komposita', label: 'Zusammengesetzte Nomen' },
  { id: 'satzglieder', label: 'Satzglieder' },
] as const;

export type TopicId = (typeof TOPICS)[number]['id'];
export type TextTypeId = (typeof TEXT_TYPES)[number]['id'];
export type FocusId = (typeof FOCI)[number]['id'];

/** Ab welcher Klasse ein Schwerpunkt vorkommt. */
export const FOCUS_FROM_GRADE: Partial<Record<FocusId, Grade>> = {
  perfekt: 2,
  futur: 3,
  pronomen: 3,
  satzglieder: 3,
};

export const LENGTHS: TextLength[] = ['kurz', 'mittel', 'lang'];
export const LENGTH_LABELS: Record<TextLength, string> = {
  kurz: 'kurz',
  mittel: 'mittel',
  lang: 'lang',
};

/** Wortzahlen je Klasse und Fassung (einschließlich). */
export const LENGTH_RANGES: Record<Grade, Record<TextLength, [number, number]>> = {
  1: { kurz: [15, 30], mittel: [31, 50], lang: [51, 80] },
  2: { kurz: [30, 50], mittel: [51, 90], lang: [91, 140] },
  3: { kurz: [50, 90], mittel: [91, 150], lang: [151, 220] },
  4: { kurz: [70, 120], mittel: [121, 200], lang: [201, 300] },
};

export interface LibraryText {
  id: string;
  title: string;
  topic: TopicId;
  grade: Grade;
  type: TextTypeId;
  focus: FocusId[];
  /** Fassungen derselben Geschichte; Absätze mit Leerzeile, Gedichtzeilen mit Zeilenumbruch. */
  variants: Partial<Record<TextLength, string>>;
  /** Nur bei Rätseln; wird nie mit eingefügt. */
  solution?: string;
}

export function countWords(text: string): number {
  return wordSpans(text).length;
}

const cache = new Map<string, LibraryText[]>();
const DEFAULT_DIR = fileURLToPath(new URL('./', import.meta.url));

/** Alle Texte der Bibliothek (einmal gelesen). */
export function libraryTexts(dir = DEFAULT_DIR): LibraryText[] {
  const known = cache.get(dir);
  if (known) return known;
  const texts = readdirSync(dir)
    .filter((name) => name.endsWith('.json'))
    .sort()
    .flatMap((name) => JSON.parse(readFileSync(`${dir}/${name}`, 'utf8')) as LibraryText[]);
  cache.set(dir, texts);
  return texts;
}

export interface TextFilter {
  topic?: string | undefined;
  grade?: number | undefined;
  type?: string | undefined;
  focus?: string | undefined;
  length?: TextLength | undefined;
  /** In Titel und allen Fassungen, Groß/klein egal. */
  contains?: string | undefined;
}

const lower = (value: string) => value.toLocaleLowerCase('de-DE');

export function findTexts(filter: TextFilter = {}, texts = libraryTexts()): LibraryText[] {
  const needle = filter.contains?.trim() ? lower(filter.contains.trim()) : '';
  return texts
    .filter((text) => {
      if (filter.topic && text.topic !== filter.topic) return false;
      if (filter.grade !== undefined && text.grade !== filter.grade) return false;
      if (filter.type && text.type !== filter.type) return false;
      if (filter.focus && !text.focus.includes(filter.focus as FocusId)) return false;
      if (filter.length && !text.variants[filter.length]) return false;
      if (needle) {
        const haystack = [text.title, ...Object.values(text.variants)].map(lower).join('\n');
        if (!haystack.includes(needle)) return false;
      }
      return true;
    })
    .sort((a, b) => a.grade - b.grade || a.title.localeCompare(b.title, 'de-DE'));
}

export interface Facet {
  id: string;
  label: string;
  count: number;
}

/** Anzahl der Texte je Thema, Textsorte und Schwerpunkt. */
export function textFacets(texts: readonly LibraryText[]): {
  topics: Facet[];
  types: Facet[];
  foci: Facet[];
} {
  const count = (
    list: readonly { id: string; label: string }[],
    has: (t: LibraryText, id: string) => boolean,
  ) => list.map(({ id, label }) => ({ id, label, count: texts.filter((t) => has(t, id)).length }));
  return {
    topics: count(TOPICS, (t, id) => t.topic === id),
    types: count(TEXT_TYPES, (t, id) => t.type === id),
    foci: count(FOCI, (t, id) => t.focus.includes(id as FocusId)),
  };
}
