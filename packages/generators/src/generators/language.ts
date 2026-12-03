import type { BaseTaskConfig, Cell } from '@abgen/model';
import type { Capacity, TaskGenerator } from '../contract.js';
import { fitCount, warn } from '../blocks.js';
import type { Rng } from '../rng.js';

/**
 * Sprache im Anfangsunterricht (Dezember 2026): Silbenteppich zum flüssigen
 * Lesen offener Silben und Satzpuzzle zum Ordnen von Wörtern.
 */

// ---------------------------------------------------------------------------
// Silbenteppich
// ---------------------------------------------------------------------------

export type SyllableCarpetConfig = BaseTaskConfig & {
  /** Konsonanten, durch Leerzeichen oder Komma getrennt („M L Sch“). */
  consonants?: string;
  /** a e i o u, oder zusätzlich au ei eu. */
  vowels?: 'basic' | 'extended';
  /** Je Konsonant eine Zeile oder gemischt. */
  layout?: 'ordered' | 'mixed';
  /** „Ma“ (Vorgabe) oder „ma“. */
  capital?: boolean;
  [key: string]: unknown;
};

/** Kästchen in mm – muss zur Darstellung passen. */
export const SYLLABLE_CELL = { width: 20, height: 12 };

const BASIC_VOWELS = ['a', 'e', 'i', 'o', 'u'];
const EXTENDED_VOWELS = [...BASIC_VOWELS, 'au', 'ei', 'eu'];

/** Konsonanten aus der Eingabe: nur Buchstaben, erster groß, Rest klein. */
export function parseConsonants(input: string | undefined): string[] {
  return (input ?? '')
    .split(/[\s,;]+/u)
    .map((token) => token.trim())
    .filter((token) => /^\p{L}+$/u.test(token))
    .map((token) => token[0]!.toUpperCase() + token.slice(1).toLowerCase());
}

function syllablesOf(config: SyllableCarpetConfig): string[][] {
  const parsed = parseConsonants(config.consonants);
  const consonants = parsed.length ? parsed : ['M', 'L'];
  const vowels = config.vowels === 'extended' ? EXTENDED_VOWELS : BASIC_VOWELS;
  return consonants.map((consonant) =>
    vowels.map((vowel) => {
      const syllable = consonant + vowel;
      return config.capital === false ? syllable.toLowerCase() : syllable;
    }),
  );
}

function mixedRows(all: string[], rows: number, cols: number, rng: Rng): string[][] {
  return Array.from({ length: rows }, () => {
    const row: string[] = [];
    for (let c = 0; c < cols; c += 1) {
      const choices = all.length > 1 ? all.filter((s) => s !== row[c - 1]) : all;
      row.push(rng.pick(choices));
    }
    return row;
  });
}

/** Slots: `size` („Spalten x Zeilen“), je Kästchen `c{Zeile}_{Spalte}`. */
export const syllableCarpetGenerator: TaskGenerator<SyllableCarpetConfig> = {
  kind: 'syllableCarpet',
  version: '1.0.0',

  generate(config, rng, capacity: Capacity): Cell[] {
    const maxCols = Math.max(1, Math.min(10, Math.floor(capacity.width / SYLLABLE_CELL.width)));
    const maxRows = fitCount(capacity, SYLLABLE_CELL.height);
    const table = syllablesOf(config);
    const rows =
      config.layout === 'mixed'
        ? mixedRows(table.flat(), maxRows, maxCols, rng)
        : table.slice(0, maxRows).map((row) => row.slice(0, maxCols));
    const cols = Math.max(...rows.map((row) => row.length));
    return [
      { slot: 'size', value: `${cols}x${rows.length}`, role: 'given' },
      ...rows.flatMap((row, r) =>
        row.map((value, c): Cell => ({ slot: `c${r}_${c}`, value, role: 'given' })),
      ),
    ];
  },

  validate(config) {
    if (config.consonants?.trim() && parseConsonants(config.consonants).length === 0) {
      return [warn('consonants', 'Bitte Konsonanten als Buchstaben eingeben, z. B. „M L S“.')];
    }
    return [];
  },
};

// ---------------------------------------------------------------------------
// Satzpuzzle
// ---------------------------------------------------------------------------

export type SentencePuzzleConfig = BaseTaskConfig & {
  /** Eigene Sätze; ohne Eingabe Sätze aus der Sammlung. */
  texts?: string[];
  [key: string]: unknown;
};

/** Höhe eines Satzes (Kärtchen und Schreiblinie) in mm – muss zur Darstellung passen. */
export const SENTENCE_ROW_MM = 22;

/** Einfache Sätze für Klasse 1/2. */
export const SENTENCE_POOL: readonly string[] = [
  'Der Hund spielt im Garten.',
  'Die Katze trinkt Milch.',
  'Mama kauft Brot.',
  'Wir gehen in die Schule.',
  'Der Ball ist rot.',
  'Lena malt ein Bild.',
  'Im Wald wohnt ein Fuchs.',
  'Tim liest ein Buch.',
  'Die Sonne scheint hell.',
  'Opa backt einen Kuchen.',
  'Das Pferd frisst Heu.',
  'Ich spiele gern Fußball.',
];

/** Wörter eines Satzes; Satzzeichen am Ende werden eigene Kärtchen. */
export function sentenceTokens(sentence: string): string[] {
  return sentence
    .trim()
    .split(/\s+/u)
    .filter(Boolean)
    .flatMap((word) => {
      const match = /^(.*?)([.!?,:;]+)$/u.exec(word);
      return match && match[1] ? [match[1], match[2]!] : [word];
    });
}

function shuffledTokens(tokens: string[], rng: Rng): string[] {
  if (new Set(tokens).size < 2) return tokens;
  for (let tries = 0; tries < 20; tries += 1) {
    const mixed = rng.shuffle(tokens);
    if (mixed.join(' ') !== tokens.join(' ')) return mixed;
  }
  return [...tokens.slice(1), tokens[0]!];
}

/** Slots je Satz `s{i}`: `w{k}` (Wörter gemischt) und `solution` (der Satz). */
export const sentencePuzzleGenerator: TaskGenerator<SentencePuzzleConfig> = {
  kind: 'sentencePuzzle',
  version: '1.0.0',

  generate(config, rng, capacity: Capacity): Cell[] {
    const count = fitCount(capacity, SENTENCE_ROW_MM);
    const own = (config.texts ?? []).map((text) => text.trim()).filter(Boolean);
    const sentences = own.length ? own.slice(0, count) : rng.shuffle(SENTENCE_POOL).slice(0, count);
    return sentences.flatMap((sentence, i): Cell[] => [
      ...shuffledTokens(sentenceTokens(sentence), rng).map((word, k): Cell => ({
        slot: `s${i}.w${k}`,
        value: word,
        role: 'given',
      })),
      { slot: `s${i}.solution`, value: sentence, role: 'solution' },
    ]);
  },

  validate() {
    return [];
  },
};
