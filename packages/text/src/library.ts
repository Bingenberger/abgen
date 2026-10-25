import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { syllables } from './syllables.js';
import { words as wordSpans } from './normalize.js';

/**
 * Inhalte für den Editor (Phase 8.3): kurze Lesetexte mit Filtern und ein
 * Wörterbuch aus dem Grundwortschatz. Beides liegt im Paket, damit es ohne
 * Netz und ohne fremde Quellen verfügbar ist.
 */

export interface LibraryText {
  id: string;
  title: string;
  /** Thema für den Filter. */
  topic: string;
  /** Klassenstufe, für die der Text gedacht ist. */
  grade: 1 | 2 | 3 | 4;
  text: string;
}

/** Kurze Lesetexte, eigens für dieses Projekt geschrieben (CC0). */
export const LIBRARY_TEXTS: LibraryText[] = [
  {
    id: 'oma-besuch',
    title: 'Bei Oma',
    topic: 'Familie',
    grade: 1,
    text: 'Mia geht zu Oma. Oma backt Kuchen. Mia hilft beim Rühren. Der Kuchen duftet gut.',
  },
  {
    id: 'der-hund',
    title: 'Der Hund',
    topic: 'Tiere',
    grade: 1,
    text: 'Bello ist ein Hund. Er bellt laut. Er läuft schnell. Am Abend schläft er in seinem Korb.',
  },
  {
    id: 'im-garten',
    title: 'Im Garten',
    topic: 'Natur',
    grade: 1,
    text: 'Im Garten blühen Blumen. Eine Biene summt. Ein Vogel sitzt im Baum. Die Sonne scheint warm.',
  },
  {
    id: 'die-schule',
    title: 'In der Schule',
    topic: 'Schule',
    grade: 2,
    text: 'In der Pause spielen die Kinder auf dem Schulhof. Lena springt Seil. Tim malt mit Kreide ein Bild auf den Boden. Dann klingelt die Glocke und alle gehen zurück in die Klasse.',
  },
  {
    id: 'der-winter',
    title: 'Winter',
    topic: 'Jahreszeiten',
    grade: 2,
    text: 'Über Nacht hat es geschneit. Der Garten ist weiß. Die Kinder bauen einen Schneemann. Sie geben ihm einen Hut und eine Nase aus einer Karotte.',
  },
  {
    id: 'am-meer',
    title: 'Am Meer',
    topic: 'Urlaub',
    grade: 2,
    text: 'Am Strand bauen Jonas und Ida eine Burg aus Sand. Das Wasser ist kalt. Eine Möwe fliegt über das Meer und ruft laut.',
  },
  {
    id: 'die-ameise',
    title: 'Die Ameise',
    topic: 'Tiere',
    grade: 3,
    text: 'Eine Ameise ist winzig, aber sehr stark. Sie trägt Blätter, die viel schwerer sind als sie selbst. Gemeinsam bauen die Ameisen einen großen Hügel aus Nadeln und kleinen Zweigen. Jede Ameise hat dabei ihre Aufgabe.',
  },
  {
    id: 'das-fahrrad',
    title: 'Das Fahrrad',
    topic: 'Verkehr',
    grade: 3,
    text: 'Paul putzt sein Fahrrad. Er pumpt die Reifen auf und ölt die Kette. Dann setzt er den Helm auf und fährt zum Sportplatz. Unterwegs hält er an der Ampel und schaut nach links und rechts.',
  },
  {
    id: 'der-wald',
    title: 'Im Wald',
    topic: 'Natur',
    grade: 3,
    text: 'Im Wald riecht es nach Moos und Pilzen. Ein Specht klopft an einen Stamm. Zwischen den Bäumen huscht ein Eichhörnchen und versteckt eine Nuss. Wer leise ist, sieht am Waldrand ein Reh.',
  },
  {
    id: 'die-bibliothek',
    title: 'In der Bibliothek',
    topic: 'Schule',
    grade: 4,
    text: 'In der Bibliothek stehen Tausende Bücher in langen Regalen. Wer ein bestimmtes Buch sucht, schaut am Computer nach, in welchem Regal es steht. Für jedes Buch gibt es eine Nummer. Ausgeliehene Bücher müssen nach drei Wochen zurückgebracht werden, sonst kostet es etwas.',
  },
  {
    id: 'das-wetter',
    title: 'Wetter beobachten',
    topic: 'Natur',
    grade: 4,
    text: 'Jeden Morgen schreibt die Klasse das Wetter auf. Sie messen die Temperatur, zählen die Wolken und schauen, aus welcher Richtung der Wind weht. Am Ende des Monats zeichnen sie ein Diagramm. So sehen sie, an wie vielen Tagen es geregnet hat.',
  },
  {
    id: 'der-markt',
    title: 'Auf dem Markt',
    topic: 'Alltag',
    grade: 4,
    text: 'Samstags ist auf dem Marktplatz viel los. An den Ständen gibt es Obst, Gemüse, Käse und Brot. Frau Berger kauft drei Äpfel, ein Pfund Karotten und zwei Brötchen. Sie bezahlt mit einem Zehn-Euro-Schein und bekommt Geld zurück.',
  },
];

export interface TextFilter {
  /** Wenigstens so viele Wörter. */
  minWords?: number | undefined;
  /** Höchstens so viele Wörter. */
  maxWords?: number | undefined;
  topic?: string | undefined;
  grade?: number | undefined;
  /** Nur Texte, die dieses Lesewort enthalten. */
  contains?: string | undefined;
}

export function countWords(text: string): number {
  return wordSpans(text).length;
}

/** Texte nach Wortanzahl, Thema, Stufe und enthaltenem Lesewort filtern. */
export function findTexts(filter: TextFilter = {}): LibraryText[] {
  const needle = filter.contains?.trim().toLocaleLowerCase('de-DE');
  return LIBRARY_TEXTS.filter((entry) => {
    const count = countWords(entry.text);
    if (filter.minWords !== undefined && count < filter.minWords) return false;
    if (filter.maxWords !== undefined && count > filter.maxWords) return false;
    if (filter.topic && entry.topic !== filter.topic) return false;
    if (filter.grade !== undefined && entry.grade !== filter.grade) return false;
    if (needle && !entry.text.toLocaleLowerCase('de-DE').includes(needle)) return false;
    return true;
  });
}

/** Alle Themen der Textbibliothek. */
export function textTopics(): string[] {
  return [...new Set(LIBRARY_TEXTS.map((entry) => entry.topic))].sort((a, b) =>
    a.localeCompare(b, 'de-DE'),
  );
}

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
