import type { BaseTaskConfig, Cell } from '@abgen/model';
import type { Capacity, TaskGenerator } from '../contract.js';
import { attempt, ImpossibleConfiguration } from '../blocks.js';
import type { Rng } from '../rng.js';

/**
 * Kästchenmuster (Dezember 2026) auf Karo zu 5 mm: Figur an einer
 * Spiegelachse ergänzen oder ein Bandornament fortsetzen.
 */

export type GridPatternDifficulty = 'easy' | 'medium' | 'hard';

export type GridPatternConfig = BaseTaskConfig & {
  taskType: 'mirror' | 'ornament';
  axis?: 'vertical' | 'horizontal';
  difficulty?: GridPatternDifficulty;
  [key: string]: unknown;
};

/** Kästchengröße in mm – muss zur Darstellung passen. */
export const GRID_PATTERN_CELL = 5;

/** Gefüllte Kästchen je Figur (Spiegeln) bzw. je Muster (Ornament). */
export const GRID_PATTERN_COUNT: Record<
  'mirror' | 'ornament',
  Record<GridPatternDifficulty, number>
> = {
  mirror: { easy: 5, medium: 9, hard: 14 },
  ornament: { easy: 3, medium: 5, hard: 7 },
};

type Pos = [number, number];
const key = ([r, c]: Pos) => `${r}_${c}`;

/** Zusammenhängende Figur aus `count` Kästchen in [rows] × [cols], ab `seed`. */
function growFigure(
  rng: Rng,
  count: number,
  seed: Pos,
  inside: (pos: Pos) => boolean,
): Pos[] | null {
  const figure: Pos[] = [seed];
  const taken = new Set([key(seed)]);
  for (let tries = 0; figure.length < count && tries < count * 40; tries += 1) {
    const [r, c] = rng.pick(figure);
    const next = rng.pick<Pos>([
      [r + 1, c],
      [r - 1, c],
      [r, c + 1],
      [r, c - 1],
    ]);
    if (inside(next) && !taken.has(key(next))) {
      taken.add(key(next));
      figure.push(next);
    }
  }
  return figure.length === count ? figure : null;
}

function mirrorCells(config: GridPatternConfig, rng: Rng, cols: number, rows: number): Cell[] {
  const vertical = (config.axis ?? 'vertical') === 'vertical';
  const count = GRID_PATTERN_COUNT.mirror[config.difficulty ?? 'medium'];
  // Längs der Achse: Hälfte der Kästchen; quer: ein Kästchen Rand.
  const along = vertical ? cols : rows;
  const across = vertical ? rows : cols;
  if (along < 8 || across < 5) {
    throw new ImpossibleConfiguration('Das Feld ist zu klein für eine Spiegelfigur.');
  }
  const m = Math.floor(along / 2);
  const figure = attempt(() => {
    const seed: Pos = [rng.int(1, across - 2), m - 1 - rng.int(0, Math.min(2, m - 2))];
    return growFigure(rng, count, seed, ([a, b]) => a >= 1 && a <= across - 2 && b >= 1 && b < m);
  }, 'Das Feld ist zu klein für eine Spiegelfigur.');
  // Figur in (quer, längs); als Zeile/Spalte ausgeben.
  const toCell = ([a, b]: Pos): Pos => (vertical ? [a, b] : [b, a]);
  return [
    { slot: 'axis', value: `${vertical ? 'v' : 'h'}${m}`, role: 'given' },
    ...figure.map((pos): Cell => ({ slot: `c${key(toCell(pos))}`, value: 1, role: 'given' })),
    ...figure.map(([a, b]): Cell => ({
      slot: `c${key(toCell([a, 2 * m - 1 - b]))}`,
      value: 1,
      role: 'solution',
    })),
  ];
}

function ornamentCells(config: GridPatternConfig, rng: Rng, cols: number, rows: number): Cell[] {
  const count = GRID_PATTERN_COUNT.ornament[config.difficulty ?? 'medium'];
  const widths = [3, 4].filter((w) => Math.floor(cols / w) >= 3);
  if (rows < 3 || widths.length === 0) {
    throw new ImpossibleConfiguration('Das Feld ist zu klein für ein Bandornament.');
  }
  const width = rng.pick(widths);
  const height = Math.min(4, rows);
  const top = Math.floor((rows - height) / 2);
  const all: Pos[] = [];
  for (let r = 0; r < height; r += 1) for (let c = 0; c < width; c += 1) all.push([r, c]);
  const unit = rng.shuffle(all).slice(0, Math.min(count, all.length - 1));
  const units = Math.floor(cols / width);
  const cells: Cell[] = [{ slot: 'band', value: `${top}:${height}:${width}`, role: 'given' }];
  for (let k = 0; k < units; k += 1) {
    for (const [r, c] of unit) {
      cells.push({
        slot: `c${top + r}_${c + k * width}`,
        value: 1,
        role: k < 2 ? 'given' : 'solution',
      });
    }
  }
  return cells;
}

/**
 * Slots: `size` („Spalten x Zeilen“), beim Spiegeln `axis` (`v{Spalte}` oder
 * `h{Zeile}`: Achse vor dieser Linie), beim Ornament `band` („oben:Höhe:Breite“),
 * und je gefülltes Kästchen `c{Zeile}_{Spalte}`.
 */
export const gridPatternGenerator: TaskGenerator<GridPatternConfig> = {
  kind: 'gridPattern',
  version: '1.0.0',

  generate(config, rng, capacity: Capacity): Cell[] {
    const cols = Math.min(60, Math.floor(capacity.width / GRID_PATTERN_CELL));
    const rows = Math.min(60, Math.floor(capacity.height / GRID_PATTERN_CELL));
    const body =
      config.taskType === 'ornament'
        ? ornamentCells(config, rng, cols, rows)
        : mirrorCells(config, rng, cols, rows);
    return [{ slot: 'size', value: `${cols}x${rows}`, role: 'given' }, ...body];
  },

  validate() {
    return [];
  },
};
