import type { Cell, OperationsConfig, Operation } from '@abgen/model';
import type { Capacity, TaskGenerator, Warning } from '../contract.js';
import type { Rng } from '../rng.js';
import {
  apply,
  attempt,
  ImpossibleConfiguration,
  checkBaseConfig,
  drawNumber,
  fitCount,
  inRange,
  matchesCrossings,
  matchesPattern,
  OPERATION_SIGN,
  warn,
} from '../blocks.js';

/**
 * Rechenpäckchen (Phase 3.3, Anhang C): Rechenarten einzeln oder gemischt,
 * Übergänge je Stelle, Einmaleins-Reihen, Division mit Rest, Verfeinerung je
 * Operand über Ziffernmuster und „schöne Päckchen“.
 */

/** Höhe einer Aufgabenzeile in mm – daraus folgt die Anzahl der Aufgaben. */
export const ROW_HEIGHT_MM = 8;

/** Versuche, eine Grundaufgabe für ein schönes Päckchen zu finden. */
const STRATEGY_TRIES = 500;

export interface Task {
  a: number;
  b: number;
  operation: Operation;
  result: number;
  remainder?: number;
}

/** Welche Stelle der Aufgabe die Lücke ist. */
export type OperationsTaskType = 'result' | 'first' | 'second' | 'mixed';

function taskTypeOf(config: OperationsConfig): OperationsTaskType {
  const value = config.taskType;
  if (value === 'first' || value === 'second' || value === 'mixed') return value;
  return 'result';
}

function drawTask(rng: Rng, config: OperationsConfig, operation: Operation): Task | null {
  const { range } = config;
  const patterns = config.patterns ?? {};

  if (operation === 'mul' || operation === 'div') {
    const tables = config.timesTables ?? [];
    const factorA =
      tables.length > 0
        ? rng.pick(tables)
        : drawNumber(rng, { range: { min: 1, max: 10 }, pattern: patterns.a });
    const factorB = drawNumber(rng, {
      range: { min: config.allowZero === true ? 0 : 1, max: 10 },
      pattern: patterns.b,
    });
    const product = factorA * factorB;

    if (operation === 'mul') {
      if (!inRange(product, range)) return null;
      if (patterns.result && !matchesPattern(product, patterns.result)) return null;
      if (!matchesCrossings(factorA, factorB, 'mul', config.crossing)) return null;
      return { a: factorA, b: factorB, operation, result: product };
    }

    // Division: Dividend aus dem Produkt, optional mit Rest.
    if (factorB === 0) return null;
    const divisor = tables.length > 0 ? factorA : factorB;
    const quotient = tables.length > 0 ? factorB : factorA;
    const remainder = config.remainder === true ? rng.int(0, Math.max(0, divisor - 1)) : 0;
    const dividend = product + remainder;
    if (!inRange(dividend, range)) return null;
    if (patterns.a && !matchesPattern(dividend, patterns.a)) return null;
    if (patterns.result && !matchesPattern(quotient, patterns.result)) return null;
    return {
      a: dividend,
      b: divisor,
      operation,
      result: quotient,
      ...(remainder > 0 ? { remainder } : {}),
    };
  }

  const a = drawNumber(rng, { range, pattern: patterns.a, allowZero: config.allowZero });
  const b = drawNumber(rng, { range, pattern: patterns.b, allowZero: config.allowZero });
  const result = apply(a, b, operation);
  if (result === null || !Number.isInteger(result)) return null;
  if (!inRange(result, range) || result < 0) return null;
  if (config.allowZero === false && (a === 0 || b === 0 || result === 0)) return null;
  if (patterns.result && !matchesPattern(result, patterns.result)) return null;
  if (!matchesCrossings(a, b, operation, config.crossing)) return null;
  return { a, b, operation, result };
}

/**
 * „Schöne Päckchen“ (Anhang C): Die Folgeaufgabe entsteht aus der ersten –
 * als Analogie, Umkehraufgabe, Tauschaufgabe oder Nachbaraufgabe.
 */
export function applyStrategy(
  task: Task,
  index: number,
  strategy: OperationsConfig['strategy'],
  range: { min: number; max: number },
): Task | null {
  if (!strategy || strategy === 'none' || index === 0) return task;

  switch (strategy) {
    case 'analogy': {
      // 3 + 4, 30 + 40, 300 + 400 …
      const factor = 10 ** index;
      const a = task.a * factor;
      const b = task.b * factor;
      const result = apply(a, b, task.operation);
      if (result === null || !inRange(result, range) || !inRange(a, range) || !inRange(b, range)) {
        return null;
      }
      return { ...task, a, b, result };
    }
    case 'swap': {
      // Tauschaufgabe: 3 + 4 und 4 + 3 (nur bei Plus und Mal sinnvoll)
      if (task.operation !== 'add' && task.operation !== 'mul') return null;
      return index % 2 === 1 ? { ...task, a: task.b, b: task.a } : task;
    }
    case 'inverse': {
      // Umkehraufgabe: aus 3 + 4 = 7 wird 7 − 4 = 3
      if (index % 2 === 0) return task;
      if (task.operation === 'add') {
        return { a: task.result, b: task.b, operation: 'sub', result: task.a };
      }
      if (task.operation === 'mul' && task.b !== 0) {
        return { a: task.result, b: task.b, operation: 'div', result: task.a };
      }
      return null;
    }
    case 'neighbour': {
      // Nachbaraufgabe: ein Summand eins größer
      const b = task.b + index;
      const result = apply(task.a, b, task.operation);
      if (result === null || !inRange(result, range) || !inRange(b, range)) return null;
      return { ...task, b, result };
    }
    default:
      return task;
  }
}

/** Zellen einer Aufgabe; `taskType` bestimmt, welche Stelle die Lücke ist. */
export function taskCells(task: Task, row: number, type: OperationsTaskType, rng: Rng): Cell[] {
  const gap: 'result' | 'first' | 'second' =
    type === 'mixed' ? rng.pick(['result', 'first', 'second'] as const) : type;

  const value = (slot: 'first' | 'second' | 'result'): number =>
    slot === 'first' ? task.a : slot === 'second' ? task.b : task.result;

  const cell = (slot: 'first' | 'second' | 'result'): Cell => ({
    slot: `r${row}.${slot}`,
    value: value(slot),
    role: gap === slot ? 'solution' : 'given',
  });

  const cells: Cell[] = [
    cell('first'),
    { slot: `r${row}.operator`, value: OPERATION_SIGN[task.operation], role: 'given' },
    cell('second'),
    cell('result'),
  ];

  if (task.remainder !== undefined) {
    cells.push({
      slot: `r${row}.remainder`,
      value: task.remainder,
      role: gap === 'result' ? 'solution' : 'given',
    });
  }
  return cells;
}

export const operationsGenerator: TaskGenerator<OperationsConfig> = {
  kind: 'operations',
  version: '1.0.0',

  generate(config, rng, capacity: Capacity): Cell[] {
    const count = fitCount(capacity, ROW_HEIGHT_MM);
    const type = taskTypeOf(config);
    const operations = config.operations.length > 0 ? config.operations : (['add'] as Operation[]);

    if (config.strategy && config.strategy !== 'none') {
      // Schöne Päckchen entstehen aus einer Grundaufgabe. Gesucht wird die
      // Grundaufgabe, mit der die meisten Zeilen in den Zahlenraum passen;
      // mindestens zwei Zeilen müssen zusammenkommen.
      const chain = (base: Task): Task[] => {
        const list: Task[] = [base];
        for (let row = 1; row < count; row += 1) {
          const next = applyStrategy(base, row, config.strategy, config.range);
          if (!next) break;
          list.push(next);
        }
        return list;
      };

      // Bei der Analogie wächst jede Zeile um den Faktor zehn. Die Grundaufgabe
      // wird deshalb aus dem passend verkleinerten Zahlenraum gezogen, zuerst
      // für die volle Zeilenzahl, dann für eine Zeile weniger.
      const configFor = (wanted: number): OperationsConfig =>
        config.strategy === 'analogy'
          ? {
              ...config,
              range: {
                min: Math.max(1, Math.min(config.range.min, 9)),
                max: Math.max(1, Math.floor(config.range.max / 10 ** (wanted - 1))),
              },
            }
          : config;

      let best: Task[] | null = null;
      for (let wanted = count; wanted >= 2 && (best?.length ?? 0) < count; wanted -= 1) {
        const drawConfig = configFor(wanted);
        for (let tries = 0; tries < STRATEGY_TRIES && (best?.length ?? 0) < wanted; tries += 1) {
          const base = drawTask(rng, drawConfig, rng.pick(operations));
          if (!base) continue;
          const list = chain(base);
          if (!best || list.length > best.length) best = list;
        }
      }
      if (!best || best.length < Math.min(2, count)) {
        throw new ImpossibleConfiguration(
          'Schönes Päckchen: Im gewählten Zahlenraum passen keine zwei zusammengehörenden Aufgaben.',
          'strategy',
        );
      }
      return best.flatMap((task, row) => taskCells(task, row, type, rng));
    }

    const cells: Cell[] = [];
    for (let row = 0; row < count; row += 1) {
      const task = attempt(
        () => drawTask(rng, config, rng.pick(operations)),
        `Rechenpäckchen Zeile ${row + 1}`,
      );
      cells.push(...taskCells(task, row, type, rng));
    }
    return cells;
  },

  validate(config): Warning[] {
    const warnings = checkBaseConfig(config);
    if (config.operations.length === 0) {
      warnings.push(warn('operations', 'Bitte mindestens eine Rechenart wählen.', 'error'));
    }
    if (config.operations.includes('div') && config.range.min < 1) {
      warnings.push(
        warn('range.min', 'Beim Teilen beginnt der Zahlenraum sinnvoll bei 1.', 'hint'),
      );
    }
    if (
      config.strategy === 'swap' &&
      config.operations.some((op) => op === 'sub' || op === 'div')
    ) {
      warnings.push(
        warn(
          'strategy',
          'Tauschaufgaben gibt es nur bei Plus und Mal; Minus und Geteilt werden übersprungen.',
          'warning',
        ),
      );
    }
    if (config.timesTables && config.timesTables.length === 0) {
      warnings.push(warn('timesTables', 'Keine Einmaleins-Reihe gewählt.', 'warning'));
    }
    if (config.remainder === true && !config.operations.includes('div')) {
      warnings.push(warn('remainder', 'Rest gibt es nur beim Teilen.', 'hint'));
    }
    return warnings;
  },
};
