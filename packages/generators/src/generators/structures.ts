import type { BaseTaskConfig, Cell } from '@abgen/model';
import type { Capacity, TaskGenerator } from '../contract.js';
import type { Rng } from '../rng.js';
import { attempt, checkBaseConfig, drawNumber, fitCount, warn } from '../blocks.js';

/**
 * Strukturierte Formate aus Phase 6.1 (Anhang C): Rechendreieck, Pfeilbild,
 * Zahlenkette und Rechentabelle. Alle folgen dem Vertrag aus Anhang A.6 und
 * benennen ihre Zellen über `slot`.
 */

type Operation = 'add' | 'sub' | 'mul' | 'div';

/** Rechnet einen Schritt eines Operators aus. */
export function applyOperator(value: number, operation: Operation, operand: number): number {
  switch (operation) {
    case 'add':
      return value + operand;
    case 'sub':
      return value - operand;
    case 'mul':
      return value * operand;
    default:
      return operand === 0 ? value : value / operand;
  }
}

export const OPERATOR_SIGN: Record<Operation, string> = {
  add: '+',
  sub: '−',
  mul: '·',
  div: ':',
};

// ---------------------------------------------------------------------------
// Rechendreieck
// ---------------------------------------------------------------------------

export type NumberTriangleConfig = BaseTaskConfig & {
  /** Addition oder Multiplikation (Anhang C). */
  operation?: 'add' | 'mul';
  [key: string]: unknown;
};

/**
 * Rechendreieck: In den Ecken stehen drei Zahlen, an jeder Seite ihre Summe
 * (bzw. ihr Produkt). Slots: `corner0..2` und `edge0..2`, wobei `edge{i}` die
 * Seite zwischen `corner{i}` und `corner{(i+1)%3}` ist.
 */
export const numberTriangleGenerator: TaskGenerator<NumberTriangleConfig> = {
  kind: 'numberTriangle',
  version: '1.0.0',

  generate(config, rng): Cell[] {
    const operation = config.operation ?? 'add';
    const taskType = config.taskType === 'edges' ? 'edges' : 'corners';
    const corners = attempt(() => {
      const values = [0, 1, 2].map(() =>
        drawNumber(rng, {
          range: {
            min: Math.max(config.range.min, operation === 'mul' ? 1 : 0),
            max:
              operation === 'mul'
                ? Math.max(2, Math.floor(Math.sqrt(config.range.max)))
                : config.range.max,
          },
          allowZero: config.allowZero === true,
        }),
      );
      const edges = [0, 1, 2].map((index) =>
        operation === 'add'
          ? values[index]! + values[(index + 1) % 3]!
          : values[index]! * values[(index + 1) % 3]!,
      );
      return edges.every((edge) => edge <= config.range.max) ? { values, edges } : null;
    }, 'Mit diesem Zahlenraum lässt sich kein Rechendreieck bilden');

    // „corners“: die Ecken sind vorgegeben, die Seiten gesucht – und umgekehrt.
    return [
      ...corners.values.map((value, index) => ({
        slot: `corner${index}`,
        value,
        role: (taskType === 'corners' ? 'given' : 'solution') as Cell['role'],
      })),
      ...corners.edges.map((value, index) => ({
        slot: `edge${index}`,
        value,
        role: (taskType === 'corners' ? 'solution' : 'given') as Cell['role'],
      })),
    ];
  },

  validate(config) {
    const problems = checkBaseConfig(config);
    if (config.range.max < 3) {
      problems.push(warn('range.max', 'Für ein Rechendreieck ist der Zahlenraum zu klein.'));
    }
    return problems;
  },
};

// ---------------------------------------------------------------------------
// Pfeilbild
// ---------------------------------------------------------------------------

export type ArrowChainConfig = BaseTaskConfig & {
  /** Anzahl der Kästchen (mindestens zwei). */
  boxes?: number;
  /** Rechenarten der Pfeile. */
  operations?: Operation[];
  /** Beidseitig: auch rückwärts rechnen (Anhang C). */
  twoWay?: boolean;
  /** Höchster Operator-Wert. */
  maxStep?: number;
  [key: string]: unknown;
};

/**
 * Pfeilbild: Kästchen mit Pfeilen dazwischen; über jedem Pfeil steht der
 * Operator. Slots: `n{i}` für die Kästchen, `op{i}` für den Pfeil davor.
 */
export const arrowChainGenerator: TaskGenerator<ArrowChainConfig> = {
  kind: 'arrowChain',
  version: '1.0.0',

  generate(config, rng): Cell[] {
    const boxes = Math.max(2, Math.min(8, config.boxes ?? 4));
    const operations = config.operations?.length
      ? config.operations
      : (['add', 'sub'] as Operation[]);
    const maxStep = config.maxStep ?? Math.max(2, Math.round(config.range.max / 4));
    const taskType = config.taskType ?? 'result';

    const chain = attempt(() => {
      const values: number[] = [
        drawNumber(rng, { range: config.range, allowZero: config.allowZero === true }),
      ];
      const steps: { operation: Operation; operand: number }[] = [];
      for (let index = 1; index < boxes; index += 1) {
        const operation = rng.pick(operations);
        const operand =
          operation === 'mul' || operation === 'div'
            ? rng.int(2, Math.max(2, Math.min(5, maxStep)))
            : rng.int(1, maxStep);
        const next = applyOperator(values[index - 1]!, operation, operand);
        if (!Number.isInteger(next) || next < config.range.min || next > config.range.max) {
          return null;
        }
        values.push(next);
        steps.push({ operation, operand });
      }
      return { values, steps };
    }, 'Mit diesen Vorgaben lässt sich kein Pfeilbild bilden');

    const cells: Cell[] = [];
    chain.values.forEach((value, index) => {
      // „result“: nur die erste Zahl steht da; „start“: nur die letzte.
      const given =
        taskType === 'start'
          ? index === chain.values.length - 1
          : taskType === 'mixed'
            ? index % 2 === 0
            : index === 0;
      cells.push({ slot: `n${index}`, value, role: given ? 'given' : 'solution' });
    });
    chain.steps.forEach((step, index) => {
      cells.push({
        slot: `op${index}`,
        value: `${OPERATOR_SIGN[step.operation]}${step.operand}`,
        role: taskType === 'operator' ? 'solution' : 'given',
      });
    });
    if (config.twoWay) {
      cells.push({ slot: 'direction', value: 'both', role: 'given' });
    }
    return cells;
  },

  validate(config) {
    const problems = checkBaseConfig(config);
    if ((config.boxes ?? 4) < 2) {
      problems.push(warn('boxes', 'Ein Pfeilbild braucht mindestens zwei Kästchen.'));
    }
    return problems;
  },
};

// ---------------------------------------------------------------------------
// Zahlenkette
// ---------------------------------------------------------------------------

export type NumberChainConfig = BaseTaskConfig & {
  /** Anzahl der Glieder. */
  length?: number;
  /** Schrittweite; ohne Angabe würfelt der Generator sie. */
  step?: number;
  operation?: 'add' | 'mul';
  [key: string]: unknown;
};

/**
 * Zahlenkette: gleichmäßige Schritte, ein Teil der Glieder ist gesucht.
 * Slots: `n{i}`, dazu `step` mit der Schrittweite.
 */
export const numberChainGenerator: TaskGenerator<NumberChainConfig> = {
  kind: 'numberChain',
  version: '1.0.0',

  generate(config, rng, capacity: Capacity): Cell[] {
    const operation = config.operation ?? 'add';
    const wanted = config.length ?? 5;
    const length = Math.max(
      3,
      Math.min(wanted, Math.max(3, fitCount({ height: capacity.width }, 18))),
    );
    const taskType = config.taskType ?? 'forward';

    const chain = attempt(() => {
      const step =
        config.step ??
        (operation === 'add'
          ? rng.int(2, Math.max(2, Math.round(config.range.max / 8)))
          : rng.int(2, 5));
      const start = drawNumber(rng, {
        range: {
          min: config.range.min,
          max: Math.max(config.range.min, Math.floor(config.range.max / 2)),
        },
        allowZero: config.allowZero === true,
      });
      const values: number[] = [start];
      for (let index = 1; index < length; index += 1) {
        const next = operation === 'add' ? values[index - 1]! + step : values[index - 1]! * step;
        if (next > config.range.max) return null;
        values.push(next);
      }
      return { values, step };
    }, 'Mit diesen Vorgaben lässt sich keine Zahlenkette bilden');

    const cells: Cell[] = chain.values.map((value, index) => ({
      slot: `n${index}`,
      value,
      role: givenInChain(index, length, taskType) ? 'given' : 'solution',
    }));
    cells.push({ slot: 'step', value: chain.step, role: 'given' });
    return cells;
  },

  validate(config) {
    const problems = checkBaseConfig(config);
    if ((config.length ?? 5) < 3) {
      problems.push(warn('length', 'Eine Zahlenkette braucht mindestens drei Glieder.'));
    }
    if (config.step !== undefined && config.step < 1) {
      problems.push(warn('step', 'Die Schrittweite muss mindestens 1 sein.'));
    }
    return problems;
  },
};

function givenInChain(index: number, length: number, taskType: string): boolean {
  if (taskType === 'backward') return index >= length - 2;
  if (taskType === 'gaps') return index % 2 === 0;
  return index < 2;
}

// ---------------------------------------------------------------------------
// Rechentabelle
// ---------------------------------------------------------------------------

export type ArithmeticTableConfig = BaseTaskConfig & {
  operation?: Operation;
  rows?: number;
  cols?: number;
  /** Kopfwerte verdecken (Anhang C). */
  hiddenHeaders?: number;
  /** Einmaleins-Reihen, aus denen die Kopfzeile gezogen wird. */
  timesTables?: number[];
  [key: string]: unknown;
};

/**
 * Rechentabelle: Kopfzeile und Kopfspalte, im Inneren das Ergebnis des
 * Operators. Slots: `h.r{i}`, `h.c{j}`, `c{i}_{j}` und `operator`.
 */
export const arithmeticTableGenerator: TaskGenerator<ArithmeticTableConfig> = {
  kind: 'arithmeticTable',
  version: '1.0.0',

  generate(config, rng): Cell[] {
    const operation = config.operation ?? 'add';
    const rows = Math.max(1, Math.min(6, config.rows ?? 3));
    const cols = Math.max(1, Math.min(6, config.cols ?? 3));

    const table = attempt(() => {
      const draw = (): number =>
        operation === 'mul' && config.timesTables?.length
          ? rng.pick(config.timesTables)
          : drawNumber(rng, {
              range: {
                min: Math.max(config.range.min, operation === 'mul' ? 1 : 0),
                max: Math.max(
                  1,
                  operation === 'mul'
                    ? Math.max(2, Math.floor(Math.sqrt(config.range.max)))
                    : Math.floor(config.range.max / 2),
                ),
              },
              allowZero: config.allowZero === true,
            });
      const left = Array.from({ length: rows }, draw);
      const top = Array.from({ length: cols }, draw);
      const values = left.map((a) => top.map((b) => applyOperator(a, operation, b)));
      const fits = values.every((row) =>
        row.every((value) => Number.isInteger(value) && value >= 0 && value <= config.range.max),
      );
      return fits ? { left, top, values } : null;
    }, 'Mit diesen Vorgaben lässt sich keine Rechentabelle bilden');

    const hidden = Math.min(config.hiddenHeaders ?? 0, rows + cols);
    const hiddenSlots = new Set(
      rng
        .shuffle([
          ...table.left.map((_, index) => `h.r${index}`),
          ...table.top.map((_, index) => `h.c${index}`),
        ])
        .slice(0, hidden),
    );

    const cells: Cell[] = [{ slot: 'operator', value: OPERATOR_SIGN[operation], role: 'given' }];
    table.left.forEach((value, index) => {
      cells.push({
        slot: `h.r${index}`,
        value,
        role: hiddenSlots.has(`h.r${index}`) ? 'solution' : 'given',
      });
    });
    table.top.forEach((value, index) => {
      cells.push({
        slot: `h.c${index}`,
        value,
        role: hiddenSlots.has(`h.c${index}`) ? 'solution' : 'given',
      });
    });
    table.values.forEach((row, rowIndex) => {
      row.forEach((value, colIndex) => {
        cells.push({ slot: `c${rowIndex}_${colIndex}`, value, role: 'solution' });
      });
    });
    return cells;
  },

  validate(config) {
    const problems = checkBaseConfig(config);
    if ((config.rows ?? 3) < 1 || (config.cols ?? 3) < 1) {
      problems.push(warn('rows', 'Die Tabelle braucht mindestens eine Zeile und eine Spalte.'));
    }
    if ((config.hiddenHeaders ?? 0) > (config.rows ?? 3) + (config.cols ?? 3)) {
      problems.push(
        warn('hiddenHeaders', 'Es lassen sich nicht mehr Kopfwerte verdecken, als es gibt.'),
      );
    }
    return problems;
  },
};

/** Hilfsfunktion für Tests und Lösungsrechner. */
export function tableValue(left: number, top: number, operation: Operation, rng?: Rng): number {
  void rng;
  return applyOperator(left, operation, top);
}
