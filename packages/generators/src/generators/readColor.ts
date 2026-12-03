import type { BaseTaskConfig, Cell } from '@abgen/model';
import type { TaskGenerator } from '../contract.js';

/**
 * Lesemalblatt (Dezember 2026): kurze Sätze „Male den Fisch blau an.“ und
 * darunter Umrissbilder. Bilder ohne Satz bleiben weiß.
 */

export type ReadColorConfig = BaseTaskConfig & {
  taskType: 'color';
  /** Anzahl der Sätze (1–8). */
  sentences?: number;
  /** Bilder ohne Satz (0–4). */
  distractors?: number;
  [key: string]: unknown;
};

export interface ReadColorWord {
  word: string;
  article: 'der' | 'die' | 'das';
}

/** Wörter mit Bild (aus den Lautbildern der Anlauttabelle). */
export const READ_COLOR_WORDS: readonly ReadColorWord[] = [
  { word: 'Affe', article: 'der' },
  { word: 'Ball', article: 'der' },
  { word: 'Dose', article: 'die' },
  { word: 'Esel', article: 'der' },
  { word: 'Fisch', article: 'der' },
  { word: 'Gabel', article: 'die' },
  { word: 'Hund', article: 'der' },
  { word: 'Igel', article: 'der' },
  { word: 'Jacke', article: 'die' },
  { word: 'Katze', article: 'die' },
  { word: 'Lampe', article: 'die' },
  { word: 'Maus', article: 'die' },
  { word: 'Pilz', article: 'der' },
  { word: 'Rose', article: 'die' },
  { word: 'Sonne', article: 'die' },
  { word: 'Tisch', article: 'der' },
  { word: 'Uhr', article: 'die' },
  { word: 'Vogel', article: 'der' },
  { word: 'Wolke', article: 'die' },
  { word: 'Zahn', article: 'der' },
  { word: 'Auto', article: 'das' },
  { word: 'Eis', article: 'das' },
  { word: 'Eule', article: 'die' },
  { word: 'Schule', article: 'die' },
  { word: 'Buch', article: 'das' },
];

export const READ_COLOR_COLORS = ['rot', 'blau', 'gelb', 'grün', 'braun', 'orange'] as const;
export type ReadColorColor = (typeof READ_COLOR_COLORS)[number];

const ACCUSATIVE = { der: 'den', die: 'die', das: 'das' } as const;

export function readColorSentence(entry: ReadColorWord, color: string): string {
  return `Male ${ACCUSATIVE[entry.article]} ${entry.word} ${color} an.`;
}

function clamp(value: unknown, min: number, max: number, fallback: number): number {
  return typeof value === 'number' && Number.isFinite(value)
    ? Math.max(min, Math.min(max, Math.round(value)))
    : fallback;
}

/** Slots: `s{k}` (Satz), je Bild `p{j}.word` und `p{j}.color` (Lösung, `null` = weiß). */
export const readColorGenerator: TaskGenerator<ReadColorConfig> = {
  kind: 'readColor',
  version: '1.0.0',

  generate(config, rng): Cell[] {
    const sentences = clamp(config.sentences, 1, 8, 4);
    const distractors = Math.min(clamp(config.distractors, 0, 4, 2), 12 - sentences);
    const words = rng.shuffle(READ_COLOR_WORDS).slice(0, sentences + distractors);
    // Bis sechs Sätze verschiedene Farben, darüber wiederholen sie sich.
    const colorPool = rng.shuffle(READ_COLOR_COLORS);
    const colors = words.slice(0, sentences).map((_, k) => colorPool[k % colorPool.length]!);
    const named = words.slice(0, sentences).map((entry, k) => ({ entry, color: colors[k]! }));
    const pictures = rng.shuffle([
      ...named,
      ...words.slice(sentences).map((entry) => ({ entry, color: null })),
    ]);
    return [
      ...named.map(({ entry, color }, k): Cell => ({
        slot: `s${k}`,
        value: readColorSentence(entry, color),
        role: 'given',
      })),
      ...pictures.flatMap(({ entry, color }, j): Cell[] => [
        { slot: `p${j}.word`, value: entry.word, role: 'given' },
        { slot: `p${j}.color`, value: color, role: 'solution' },
      ]),
    ];
  },

  validate() {
    return [];
  },
};
