import type { TaskKind } from '@abgen/model';
import { syllables, type WordEntry } from '@abgen/text';
import type { InsertOptions } from '../../state/actions.js';
import type { ToolType } from '../../state/factories.js';

/**
 * Übungen aus der Auswahl der Wortlisten-Werkstatt. Jede Übung bekommt eine Kopie der
 * Wörter (keine Verknüpfung); danach lassen sie sich in ihren Einstellungen ändern.
 */

export type ExerciseId =
  | 'wordSearch'
  | 'scramble'
  | 'crossword'
  | 'syllablePuzzle'
  | 'gapWords'
  | 'abcOrder'
  | 'pictureWrite'
  | 'wordPictureMatch';

export interface ExerciseOption {
  id: ExerciseId;
  label: string;
  /** Braucht ein Bild je Wort. */
  needsPictures: boolean;
}

export interface ExerciseInsert {
  type: ToolType;
  options: InsertOptions;
}

export interface ExerciseContext {
  /** Bild je Wort (Asset-ID), für Formate mit Bildern. */
  pictures?: Record<string, string>;
  /** Angabe aus „Enthält alle von“ (Lückenwörter). */
  containsAll?: string;
}

/** Höchstens so viele Schüttelwörter auf einmal: jedes wird eine eigene Wolke. */
export const MAX_SCRAMBLE = 8;
/** Mehr Silbenkärtchen passen nicht ins Feld. */
export const MAX_SYLLABLE_WORDS = 8;
/** Mehr Bilder holen, als ins Feld passen, füllte nur das Bildlager. */
export const MAX_PICTURE_WORDS = 12;

const syllableForm = (entry: WordEntry) => entry.syllables ?? syllables(entry.word).join('=');

/** Welche der ausgewählten Wörter eine Übung nimmt (vor dem Holen von Bildern). */
export function exerciseWords(id: ExerciseId, entries: readonly WordEntry[]): WordEntry[] {
  switch (id) {
    case 'scramble':
      return entries.slice(0, MAX_SCRAMBLE);
    case 'syllablePuzzle':
      // Einsilbige Wörter lassen sich nicht zerlegen.
      return entries
        .filter((entry) => syllableForm(entry).includes('='))
        .slice(0, MAX_SYLLABLE_WORDS);
    case 'pictureWrite':
    case 'wordPictureMatch':
      return entries.slice(0, MAX_PICTURE_WORDS);
    default:
      return [...entries];
  }
}

export function exerciseOptions(): ExerciseOption[] {
  return [
    { id: 'wordSearch', label: 'Wortsuche', needsPictures: false },
    { id: 'scramble', label: 'Schüttelwörter', needsPictures: false },
    { id: 'crossword', label: 'Kreuzworträtsel', needsPictures: false },
    { id: 'syllablePuzzle', label: 'Silbenrätsel', needsPictures: false },
    { id: 'gapWords', label: 'Lückenwörter', needsPictures: false },
    { id: 'abcOrder', label: 'ABC-Ordnen', needsPictures: false },
    { id: 'pictureWrite', label: 'Schreib das Wort zum Bild', needsPictures: true },
    { id: 'wordPictureMatch', label: 'Wort und Bild verbinden', needsPictures: true },
  ];
}

const task = (taskKind: TaskKind, taskConfig: Record<string, unknown>): ExerciseInsert => ({
  type: 'task',
  options: { taskKind, taskConfig },
});

/** Was „Übung erstellen“ einfügt – rein, damit es sich prüfen lässt. */
export function exerciseInsert(
  id: ExerciseId,
  entries: readonly WordEntry[],
  context: ExerciseContext,
): ExerciseInsert[] {
  const chosen = exerciseWords(id, entries);
  const words = chosen.map((entry) => entry.word);
  switch (id) {
    case 'wordSearch': {
      // Das längste Wort muss in eine Zeile passen (Vorgabe 10 × 10, höchstens 30).
      const size = Math.min(30, Math.max(10, ...words.map((word) => [...word].length)));
      return [{ type: 'wordSearch', options: { patch: { words, cols: size, rows: size } } }];
    }
    case 'scramble':
      return words.map((text) => ({ type: 'letterCloud', options: { patch: { text } } }));
    case 'crossword':
      return [task('crossword', { entries: words.map((word) => ({ word, clue: '' })) })];
    case 'gapWords': {
      const letters = context.containsAll?.trim();
      return [
        task('gapWords', {
          words,
          ...(letters ? { gaps: 'letters', letters } : { gaps: 'vowels' }),
        }),
      ];
    }
    case 'abcOrder':
      return [task('abcOrder', { words })];
    case 'pictureWrite':
    case 'wordPictureMatch': {
      const pictures = context.pictures ?? {};
      const withPicture = words.filter((word) => pictures[word]);
      const used = Object.fromEntries(withPicture.map((word) => [word, pictures[word]!]));
      return [task(id, { words: withPicture, pictures: used })];
    }
    case 'syllablePuzzle':
      return [
        task('syllablePuzzle', {
          words: chosen.map(syllableForm),
        }),
      ];
  }
}
