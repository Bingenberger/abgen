import type { Cell, NumberHouseConfig } from '@abgen/model';
import type { Capacity, TaskGenerator, Warning } from '../contract.js';
import { attempt, checkBaseConfig, drawNumber, warn } from '../blocks.js';

/**
 * Zahlenhaus (Phase 3.3, Anhang C): Im Dach steht die Zielzahl, in jedem
 * Stockwerk zwei Zahlen, die zusammen die Zielzahl ergeben. Slots heißen
 * `roof` sowie `f{Stockwerk}.left` und `f{Stockwerk}.right` (Anhang A.6).
 */

export type NumberHouseTaskType = 'halves' | 'roof' | 'mixed';

/** Alle Zerlegungen einer Zahl, ohne Dopplungen durch Tauschen. */
export function decompositions(target: number, allowZero: boolean): [number, number][] {
  const pairs: [number, number][] = [];
  const start = allowZero ? 0 : 1;
  for (let left = start; left <= target - start; left += 1) {
    pairs.push([left, target - left]);
  }
  return pairs;
}

export const numberHouseGenerator: TaskGenerator<NumberHouseConfig> = {
  kind: 'numberHouse',
  version: '1.0.0',

  generate(config, rng, _capacity: Capacity): Cell[] {
    const allowZero = config.allowZero === true;
    const taskType = (config.taskType as NumberHouseTaskType) ?? 'halves';
    const patterns = config.patterns ?? {};

    const target = attempt(() => {
      const value = drawNumber(rng, {
        range: config.range,
        pattern: patterns.roof,
        allowZero: false,
      });
      const pairs = decompositions(value, allowZero);
      return pairs.length >= config.floors ? value : null;
    }, 'Zahlenhaus');

    const pairs = rng.shuffle(decompositions(target, allowZero)).slice(0, config.floors);
    // Von der größten linken Zahl abwärts – so steht das Haus ordentlich.
    pairs.sort((a, b) => a[0] - b[0]);

    const cells: Cell[] = [
      { slot: 'roof', value: target, role: taskType === 'roof' ? 'solution' : 'given' },
    ];

    pairs.forEach(([left, right], floor) => {
      const hideRight = taskType === 'mixed' ? rng.chance(0.5) : taskType === 'halves';
      cells.push({
        slot: `f${floor}.left`,
        value: left,
        role: taskType === 'roof' ? 'given' : hideRight ? 'given' : 'solution',
      });
      cells.push({
        slot: `f${floor}.right`,
        value: right,
        role: taskType === 'roof' ? 'given' : hideRight ? 'solution' : 'given',
      });
    });

    return cells;
  },

  validate(config): Warning[] {
    const warnings = checkBaseConfig(config);
    if (config.floors < 1) {
      warnings.push(warn('floors', 'Ein Zahlenhaus braucht mindestens ein Stockwerk.', 'error'));
    }
    const largest = config.range.max;
    const possible = decompositions(largest, config.allowZero === true).length;
    if (config.floors > possible) {
      warnings.push(
        warn(
          'floors',
          `Für ${largest} gibt es nur ${possible} Zerlegungen; so viele Stockwerke passen nicht.`,
          'error',
        ),
      );
    }
    if (config.range.min < 2) {
      warnings.push(warn('range.min', 'Unter 2 lässt sich kaum zerlegen.', 'hint'));
    }
    return warnings;
  },
};
