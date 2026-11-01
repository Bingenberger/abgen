import type { Cell, NumberWallConfig } from '@abgen/model';
import type { Capacity, TaskGenerator, Warning } from '../contract.js';
import type { Rng } from '../rng.js';
import { attempt, checkBaseConfig, drawNumber, inRange, matchesPattern, warn } from '../blocks.js';

/**
 * Zahlenmauer (Phase 3.3, Anhang C): Die unterste Reihe sind die Bausteine,
 * darüber steht jeweils die Summe (oder das Produkt) der beiden darunter.
 * Slots heißen `r{Reihe}c{Spalte}`, Reihe 0 ist die unterste (Anhang A.9).
 */

export type NumberWallTaskType = 'base' | 'roof' | 'mixed' | 'gaps';

export interface Wall {
  /** `rows[0]` ist die unterste Reihe. */
  rows: number[][];
}

/** Baut die Mauer aus der untersten Reihe auf. */
export function buildWall(base: number[], operation: 'add' | 'mul'): Wall {
  const rows: number[][] = [base];
  for (let level = 1; level < base.length; level += 1) {
    const previous = rows[level - 1]!;
    rows.push(
      previous
        .slice(0, -1)
        .map((value, index) =>
          operation === 'add' ? value + previous[index + 1]! : value * previous[index + 1]!,
        ),
    );
  }
  return { rows };
}

function drawWall(rng: Rng, config: NumberWallConfig): Wall | null {
  const patterns = config.patterns ?? {};
  const base = Array.from({ length: config.levels }, () =>
    drawNumber(rng, {
      range:
        config.operation === 'mul' ? { min: 1, max: Math.min(10, config.range.max) } : config.range,
      pattern: patterns.base,
      allowZero: config.allowZero,
    }),
  );
  const wall = buildWall(base, config.operation);
  const top = wall.rows[wall.rows.length - 1]![0]!;
  if (!inRange(top, config.range)) return null;
  if (patterns.top && !matchesPattern(top, patterns.top)) return null;
  return wall;
}

/** Welche Zellen vorgegeben sind, hängt vom Aufgabentyp ab. */
export function wallRoles(
  wall: Wall,
  taskType: NumberWallTaskType,
  rng: Rng,
  operation: 'add' | 'mul' = 'add',
): Map<string, 'given' | 'solution'> {
  const roles = new Map<string, 'given' | 'solution'>();
  const slot = (row: number, col: number) => `r${row}c${col}`;
  const levels = wall.rows.length;

  for (const [row, values] of wall.rows.entries()) {
    for (let col = 0; col < values.length; col += 1) {
      roles.set(slot(row, col), row === 0 ? 'given' : 'solution');
    }
  }

  if (taskType === 'base') return roles;

  if (taskType === 'roof') {
    // Dach vorgegeben, dafür eine Lücke in der Grundreihe.
    roles.set(slot(levels - 1, 0), 'given');
    const gap = rng.int(0, wall.rows[0]!.length - 1);
    roles.set(slot(0, gap), 'solution');
    return roles;
  }

  if (taskType === 'gaps') {
    // Zwei Lücken in der Grundreihe, dafür eine Zahl weiter oben.
    const first = rng.int(0, wall.rows[0]!.length - 1);
    roles.set(slot(0, first), 'solution');
    roles.set(slot(levels - 1, 0), 'given');
    const middle = Math.max(1, Math.floor(levels / 2));
    roles.set(slot(middle, rng.int(0, wall.rows[middle]!.length - 1)), 'given');
    return roles;
  }

  // Nur Vorgaben entfernen, wenn sämtliche Steine weiterhin eindeutig ableitbar sind.
  const inferable = () => {
    const known = new Set([...roles].filter(([, role]) => role === 'given').map(([key]) => key));
    for (let pass = 0; pass < wall.rows.flat().length; pass += 1) {
      for (let row = 0; row < levels - 1; row += 1) {
        for (let col = 0; col < wall.rows[row]!.length - 1; col += 1) {
          const a = slot(row, col),
            b = slot(row, col + 1),
            top = slot(row + 1, col);
          if (known.has(a) && known.has(b)) known.add(top);
          // Bei Null ist die Umkehrung einer Multiplikation nicht eindeutig.
          const multiplication = operation === 'mul';
          if (known.has(top) && known.has(a) && (!multiplication || wall.rows[row]![col] !== 0))
            known.add(b);
          if (known.has(top) && known.has(b) && (!multiplication || wall.rows[row]![col + 1] !== 0))
            known.add(a);
        }
      }
    }
    return known.size === roles.size;
  };
  // Zusätzliche obere Vorgaben ermöglichen Rückwärtsrechnen.
  roles.set(slot(levels - 1, 0), 'given');
  const total = wall.rows.flat().length;
  const swaps = Math.max(1, Math.round(total / 4));
  for (let index = 0; index < swaps; index += 1) {
    const row = rng.int(0, levels - 1);
    const col = rng.int(0, wall.rows[row]!.length - 1);
    const key = slot(row, col);
    const previous = roles.get(key)!;
    roles.set(key, previous === 'given' ? 'solution' : 'given');
    if (!inferable()) roles.set(key, previous);
  }
  // Mindestens eine vorgegebene Zahl, sonst ist nichts zu rechnen.
  if (![...roles.values()].includes('given')) roles.set(slot(0, 0), 'given');
  return roles;
}

export const numberWallGenerator: TaskGenerator<NumberWallConfig> = {
  kind: 'numberWall',
  version: '1.0.0',

  generate(config, rng, _capacity: Capacity): Cell[] {
    const wall = attempt(() => drawWall(rng, config), 'Zahlenmauer');
    const roles = wallRoles(
      wall,
      (config.taskType as NumberWallTaskType) ?? 'base',
      rng,
      config.operation,
    );
    const cells: Cell[] = [];
    for (const [row, values] of wall.rows.entries()) {
      for (const [col, value] of values.entries()) {
        const slot = `r${row}c${col}`;
        cells.push({ slot, value, role: roles.get(slot) ?? 'solution' });
      }
    }
    return cells;
  },

  validate(config): Warning[] {
    const warnings = checkBaseConfig(config);
    if (config.levels < 2) {
      warnings.push(warn('levels', 'Eine Zahlenmauer braucht mindestens zwei Ebenen.', 'error'));
    }
    if (config.levels > 5) {
      warnings.push(
        warn('levels', 'Mehr als fünf Ebenen werden in der Grundschule selten genutzt.', 'hint'),
      );
    }
    if (config.operation === 'mul' && config.range.max < 100) {
      warnings.push(
        warn(
          'range.max',
          'Multiplikative Mauern wachsen schnell; ein größerer Zahlenraum hilft.',
          'hint',
        ),
      );
    }
    const smallest = Math.max(1, config.range.min);
    if (config.operation === 'add' && smallest * 2 ** (config.levels - 1) > config.range.max) {
      warnings.push(
        warn(
          'range.max',
          `Mit ${config.levels} Ebenen wird das Dach größer als ${config.range.max}. Zahlenraum vergrößern oder Ebenen verringern.`,
          'error',
        ),
      );
    }
    return warnings;
  },
};
