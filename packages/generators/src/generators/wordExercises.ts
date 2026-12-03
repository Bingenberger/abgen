import type { BaseTaskConfig, Cell } from '@abgen/model';
import type { Capacity, TaskGenerator } from '../contract.js';
import { fitCount, warn } from '../blocks.js';
import type { Rng } from '../rng.js';

/**
 * Übungen mit Wörtern aus der Wortlisten-Werkstatt (Dezember 2026): Lückenwörter und
 * ABC-Ordnen. Die Wörter stehen als Kopie in der Aufgabe.
 */

// ---------------------------------------------------------------------------
// Lückenwörter
// ---------------------------------------------------------------------------

export type GapMode = 'vowels' | 'letters' | 'random';

export type GapWordsConfig = BaseTaskConfig & {
  words?: string[];
  /** Vokale (mit Zwielauten), bestimmte Buchstaben oder ein zufälliger Buchstabe. */
  gaps?: GapMode;
  /** Bei `letters`: die Buchstaben(gruppen), z. B. „ie“ oder „sch ck“. */
  letters?: string;
  [key: string]: unknown;
};

/** Zeilenhöhe in mm – muss zur Darstellung passen. */
export const GAP_ROW_MM = 14;
/** Ab dieser Breite zwei Spalten. */
export const GAP_TWO_COLUMNS_MM = 120;
const GAP_DEFAULT = ['Biene', 'Brief', 'Tasche', 'Schule'];
/** Vokale; Zwielaute und „ie“ zählen als eine Lücke. */
const VOWEL_UNITS = ['äu', 'au', 'ei', 'eu', 'ie', 'a', 'e', 'i', 'o', 'u', 'ä', 'ö', 'ü'];

export interface GapPart {
  text: string;
  gap: boolean;
}

const lower = (value: string) => value.toLocaleLowerCase('de-DE');

function units(letters: string | undefined): string[] {
  return (letters ?? '')
    .split(/[\s,;]+/u)
    .map((unit) => lower(unit.trim()))
    .filter(Boolean)
    .sort((a, b) => b.length - a.length);
}

/** Teile eines Wortes mit Lücken; zusammenhängende Teile ohne Lücke werden zusammengefasst. */
export function gapParts(word: string, mode: GapMode, letters?: string, rng?: Rng): GapPart[] {
  const parts: GapPart[] = [];
  const push = (text: string, gap: boolean) => {
    const last = parts.at(-1);
    if (last && !last.gap && !gap) last.text += text;
    else parts.push({ text, gap });
  };
  if (mode === 'random') {
    const chars = [...word];
    const candidates = chars
      .map((char, index) => ({ char, index }))
      .filter(({ char, index }) => index > 0 && /\p{L}/u.test(char));
    if (!candidates.length || !rng) return [{ text: word, gap: false }];
    const { index } = rng.pick(candidates);
    chars.forEach((char, i) => push(char, i === index));
    return parts;
  }
  const list = mode === 'vowels' ? VOWEL_UNITS : units(letters);
  const text = lower(word);
  let index = 0;
  while (index < word.length) {
    const unit = list.find((candidate) => text.startsWith(candidate, index));
    if (unit) {
      push(word.slice(index, index + unit.length), true);
      index += unit.length;
    } else {
      push(word[index]!, false);
      index += 1;
    }
  }
  return parts;
}

const hasGap = (parts: GapPart[]) => parts.some((part) => part.gap);

function gapWords(config: GapWordsConfig): string[] {
  const own = (config.words ?? []).map((word) => word.trim()).filter(Boolean);
  return own.length ? own : GAP_DEFAULT;
}

/** Slots je Wort `w{i}.p{k}`: Teile in Reihenfolge, Lücken mit der Rolle `solution`. */
export const gapWordsGenerator: TaskGenerator<GapWordsConfig> = {
  kind: 'gapWords',
  version: '1.0.0',

  generate(config, rng, capacity: Capacity): Cell[] {
    const columns = capacity.width >= GAP_TWO_COLUMNS_MM ? 2 : 1;
    const count = fitCount(capacity, GAP_ROW_MM) * columns;
    const mode = config.gaps ?? 'vowels';
    const rows = gapWords(config)
      .map((word) => gapParts(word, mode, config.letters, rng))
      .filter(hasGap)
      .slice(0, count);
    return rows.flatMap((parts, i) =>
      parts.map((part, k): Cell => ({
        slot: `w${i}.p${k}`,
        value: part.text,
        role: part.gap ? 'solution' : 'given',
      })),
    );
  },

  validate(config) {
    const mode = config.gaps ?? 'vowels';
    if (mode === 'letters' && !units(config.letters).length) {
      return [warn('letters', 'Bitte angeben, welche Buchstaben fehlen sollen (z. B. „ie“).')];
    }
    if (mode === 'random') return [];
    const without = gapWords(config).filter(
      (word) => !hasGap(gapParts(word, mode, config.letters)),
    );
    return without.length
      ? [warn('words', `Ohne Lücke und daher weggelassen: ${without.join(', ')}.`)]
      : [];
  },
};

// ---------------------------------------------------------------------------
// ABC-Ordnen
// ---------------------------------------------------------------------------

export type AbcOrderConfig = BaseTaskConfig & {
  words?: string[];
  [key: string]: unknown;
};

/** Höhe der Wortzeile oben und je Schreiblinie in mm – muss zur Darstellung passen. */
export const ABC_WORDS_MM = 14;
export const ABC_LINE_MM = 12;
const ABC_DEFAULT = ['Hund', 'Apfel', 'Zebra', 'Maus', 'Ente'];
const ABC_MAX = 20;

/** Alphabetisch wie im Wörterbuch: Umlaute wie ihr Grundvokal, Groß/klein egal. */
export function abcSort(words: readonly string[]): string[] {
  return [...words].sort((a, b) => a.localeCompare(b, 'de', { sensitivity: 'base' }));
}

/** Slots: `w{k}` die Wörter gemischt, `o{k}` das k-te Wort in ABC-Reihenfolge (Lösung). */
export const abcOrderGenerator: TaskGenerator<AbcOrderConfig> = {
  kind: 'abcOrder',
  version: '1.0.0',

  generate(config, rng, capacity: Capacity): Cell[] {
    const columns = capacity.width >= GAP_TWO_COLUMNS_MM ? 2 : 1;
    const lines = Math.max(1, Math.floor((capacity.height - ABC_WORDS_MM) / ABC_LINE_MM));
    const own = [...new Set((config.words ?? []).map((word) => word.trim()).filter(Boolean))];
    const words = (own.length ? own : ABC_DEFAULT).slice(0, Math.min(ABC_MAX, lines * columns));
    const sorted = abcSort(words);
    let mixed = rng.shuffle(words);
    for (let tries = 0; tries < 10 && words.length > 1; tries += 1) {
      if (mixed.join() !== sorted.join()) break;
      mixed = rng.shuffle(words);
    }
    return [
      ...mixed.map((value, k): Cell => ({ slot: `w${k}`, value, role: 'given' })),
      ...sorted.map((value, k): Cell => ({ slot: `o${k}`, value, role: 'solution' })),
    ];
  },

  validate(config) {
    const words = (config.words ?? []).filter((word) => word.trim());
    return words.length === 1
      ? [warn('words', 'Zum Ordnen braucht es mindestens zwei Wörter.')]
      : [];
  },
};
