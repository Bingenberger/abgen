import type { WordSearchItem } from '@abgen/model';
import type { Rng } from '../rng.js';
import { attempt } from '../blocks.js';

/**
 * Wortsuchrätsel (Phase 5.3). Die Wörter werden der Länge nach eingetragen;
 * gleiche Buchstaben dürfen sich kreuzen. Was nicht passt, meldet der
 * Generator zurück, statt es stillschweigend wegzulassen.
 */

export interface Placement {
  word: string;
  row: number;
  col: number;
  /** Richtung als Schritt je Zeile und Spalte. */
  dRow: number;
  dCol: number;
}

export interface WordSearchResult {
  grid: string[][];
  placed: Placement[];
  /** Wörter, für die kein Platz war. */
  missing: string[];
}

export type Direction = { dRow: number; dCol: number };

/** Richtungen je Schwierigkeit (Anhang C: Wortsuchrätsel). */
export const DIRECTIONS: Record<WordSearchItem['difficulty'], Direction[]> = {
  // leicht: nur vorwärts, waagerecht und senkrecht
  easy: [
    { dRow: 0, dCol: 1 },
    { dRow: 1, dCol: 0 },
  ],
  // mittel: zusätzlich schräg nach unten
  medium: [
    { dRow: 0, dCol: 1 },
    { dRow: 1, dCol: 0 },
    { dRow: 1, dCol: 1 },
    { dRow: 1, dCol: -1 },
  ],
  // schwer: alle acht Richtungen, also auch rückwärts
  hard: [
    { dRow: 0, dCol: 1 },
    { dRow: 0, dCol: -1 },
    { dRow: 1, dCol: 0 },
    { dRow: -1, dCol: 0 },
    { dRow: 1, dCol: 1 },
    { dRow: 1, dCol: -1 },
    { dRow: -1, dCol: 1 },
    { dRow: -1, dCol: -1 },
  ],
};

/** Häufigkeit der Buchstaben im Deutschen – Füllbuchstaben fallen so weniger auf. */
const FILLER = 'EEEEEENNNNNIIIISSSSRRRRAAATTTTDDHHUULLCCGGMMOOBBWWFFKKZZPVJYXQ';

/** Umlaute und ß nach Vorgabe schreiben. */
export function normalizeWord(
  word: string,
  item: Pick<WordSearchItem, 'umlauts' | 'case'>,
): string {
  let out = word.trim();
  if (item.umlauts === 'expand') {
    out = out
      .replaceAll('Ä', 'Ae')
      .replaceAll('Ö', 'Oe')
      .replaceAll('Ü', 'Ue')
      .replaceAll('ä', 'ae')
      .replaceAll('ö', 'oe')
      .replaceAll('ü', 'ue')
      .replaceAll('ß', 'ss');
  }
  if (item.case === 'upper') out = out.toLocaleUpperCase('de-DE');
  if (item.case === 'lower') out = out.toLocaleLowerCase('de-DE');
  return out.replaceAll(/\s+/gu, '');
}

function fits(
  grid: (string | null)[][],
  word: string,
  row: number,
  col: number,
  direction: Direction,
): boolean {
  const rows = grid.length;
  const cols = grid[0]!.length;
  const chars = [...word];
  for (let index = 0; index < chars.length; index += 1) {
    const r = row + direction.dRow * index;
    const c = col + direction.dCol * index;
    if (r < 0 || c < 0 || r >= rows || c >= cols) return false;
    const current = grid[r]![c];
    if (current !== null && current !== chars[index]) return false;
  }
  return true;
}

function write(
  grid: (string | null)[][],
  word: string,
  row: number,
  col: number,
  direction: Direction,
): void {
  [...word].forEach((char, index) => {
    grid[row + direction.dRow * index]![col + direction.dCol * index] = char;
  });
}

export type WordSearchConfig = Pick<
  WordSearchItem,
  'cols' | 'rows' | 'words' | 'difficulty' | 'umlauts' | 'case'
>;

/** Rätsel aufbauen; gleicher Seed ergibt dasselbe Raster. */
export function buildWordSearch(config: WordSearchConfig, rng: Rng): WordSearchResult {
  const grid: (string | null)[][] = Array.from({ length: config.rows }, () =>
    Array.from({ length: config.cols }, () => null),
  );
  const directions = DIRECTIONS[config.difficulty];
  const prepared = config.words
    .map((word) => normalizeWord(word, config))
    .filter((word) => word.length > 1)
    .sort((a, b) => b.length - a.length);

  const placed: Placement[] = [];
  const missing: string[] = [];

  for (const word of prepared) {
    let done: boolean;
    try {
      const spot = attempt(
        () => {
          const direction = rng.pick(directions);
          const row = rng.int(0, config.rows - 1);
          const col = rng.int(0, config.cols - 1);
          return fits(grid, word, row, col, direction) ? { row, col, direction } : null;
        },
        `„${word}“ passt nicht in das Raster`,
        400,
      );
      write(grid, word, spot.row, spot.col, spot.direction);
      placed.push({
        word,
        row: spot.row,
        col: spot.col,
        dRow: spot.direction.dRow,
        dCol: spot.direction.dCol,
      });
      done = true;
    } catch {
      done = false;
    }
    if (!done) missing.push(word);
  }

  const filled = grid.map((row) =>
    row.map((cell) => cell ?? FILLER[rng.int(0, FILLER.length - 1)]!),
  );
  const cased =
    config.case === 'lower'
      ? filled.map((row) => row.map((cell) => cell.toLocaleLowerCase('de-DE')))
      : config.case === 'upper'
        ? filled.map((row) => row.map((cell) => cell.toLocaleUpperCase('de-DE')))
        : filled;

  return { grid: cased, placed, missing };
}

/** Felder, die zu einem gefundenen Wort gehören (Lösungsblatt). */
export function solutionCells(placed: readonly Placement[]): Set<string> {
  const cells = new Set<string>();
  for (const entry of placed) {
    [...entry.word].forEach((_, index) => {
      cells.add(`${entry.row + entry.dRow * index}:${entry.col + entry.dCol * index}`);
    });
  }
  return cells;
}
