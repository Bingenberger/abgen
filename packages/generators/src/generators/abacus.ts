import type { BaseTaskConfig, Cell } from '@abgen/model';
import type { Capacity, TaskGenerator } from '../contract.js';
import { attempt, checkBaseConfig, fitCount, warn } from '../blocks.js';

/**
 * Rechenrahmen (Dezember 2026): Zwanziger- oder Hunderterrahmen, je Stange zehn
 * Kugeln (fünf rot, fünf weiß). „Ablesen“: Kugeln geschoben, Zahl gesucht.
 * „Einzeichnen“: Zahl gegeben, Kugeln anmalen.
 */

export type AbacusSize = 20 | 100;

export type AbacusConfig = BaseTaskConfig & {
  size?: AbacusSize;
  taskType: 'read' | 'draw';
  [key: string]: unknown;
};

/** Platz eines Rechenrahmens in mm – muss zur Darstellung passen. */
export function abacusCell(size: AbacusSize): { width: number; height: number } {
  return size === 100 ? { width: 66, height: 54 } : { width: 66, height: 18 };
}

export function abacusSizeOf(config: { size?: unknown; range: { max: number } }): AbacusSize {
  if (config.size === 20 || config.size === 100) return config.size;
  return config.range.max > 20 ? 100 : 20;
}

const UNIQUE_TRIES = 40;

/** Slots: `size` (20 oder 100), je Rahmen `t{i}.value`. */
export const abacusGenerator: TaskGenerator<AbacusConfig> = {
  kind: 'abacus',
  version: '1.0.0',

  generate(config, rng, capacity: Capacity): Cell[] {
    const size = abacusSizeOf(config);
    const cell = abacusCell(size);
    const cols = Math.max(1, Math.floor(capacity.width / cell.width));
    const count =
      capacity.maxTasks !== undefined
        ? Math.max(1, capacity.maxTasks)
        : cols * fitCount(capacity, cell.height);
    const max = Math.min(config.range.max, size);
    const min = Math.max(1, Math.min(config.range.min, max));
    const role = config.taskType === 'draw' ? 'given' : 'solution';
    const seen = new Set<number>();
    const cells: Cell[] = [{ slot: 'size', value: size, role: 'given' }];
    for (let index = 0; index < count; index += 1) {
      let tries = 0;
      const value = attempt(() => {
        const candidate = rng.int(min, max);
        tries += 1;
        if (seen.has(candidate) && tries < UNIQUE_TRIES && seen.size < max - min + 1) return null;
        return candidate;
      }, 'Mit diesem Zahlenraum lässt sich kein Rechenrahmen füllen');
      seen.add(value);
      cells.push({ slot: `t${index}.value`, value, role });
    }
    return cells;
  },

  validate(config) {
    const problems = checkBaseConfig(config);
    const size = abacusSizeOf(config);
    if (config.range.max > size) {
      problems.push(
        warn(
          'range.max',
          `Im ${size === 20 ? 'Zwanziger' : 'Hunderter'}rahmen gehen Zahlen bis ${size}.`,
          'hint',
        ),
      );
    }
    return problems;
  },
};
