import type { BaseTaskConfig, Cell, WrittenMethodConfig } from '@abgen/model';
import type { Capacity, TaskGenerator } from '../contract.js';
import { attempt, checkBaseConfig, drawNumber, fitCount, warn } from '../blocks.js';
import { OPERATOR_SIGN } from './structures.js';

/**
 * Rechenverfahren aus Phase 6.1 (Anhang C): schriftliche Verfahren,
 * halbschriftliches Rechnen, Zerlegungsaufgaben und Vergleichsaufgaben.
 */

/** Ziffern einer Zahl, von links nach rechts, auf `places` Stellen aufgefüllt. */
export function digitsOf(value: number, places: number): number[] {
  const text = String(Math.abs(value)).padStart(places, ' ');
  return [...text].map((char) => (char === ' ' ? -1 : Number(char)));
}

/** Stellenzahl der größten beteiligten Zahl. */
export function placesNeeded(values: number[]): number {
  return Math.max(...values.map((value) => String(Math.abs(value)).length));
}

// ---------------------------------------------------------------------------
// Schriftliche Verfahren
// ---------------------------------------------------------------------------

/**
 * Schriftliches Rechnen: Slots `a{row}.d{place}` für die Summanden,
 * `r.d{place}` für das Ergebnis, `c.d{place}` für die Überträge und
 * `operator`. Stellen zählen von links (Stelle 0 = höchster Wert).
 */
export const writtenMethodGenerator: TaskGenerator<WrittenMethodConfig> = {
  kind: 'writtenMethod',
  version: '1.0.0',

  generate(config, rng): Cell[] {
    const operands = Math.max(2, Math.min(5, config.operands));
    const operation = config.operation;

    const task = attempt(() => {
      const values = Array.from({ length: operands }, () =>
        drawNumber(rng, {
          range: {
            min: Math.max(config.range.min, 10),
            max:
              operation === 'mul'
                ? Math.max(10, Math.floor(config.range.max / 10))
                : config.range.max,
          },
          allowZero: false,
        }),
      );
      if (operation === 'sub') values.sort((a, b) => b - a);

      const result = values.reduce((total, value, index) => {
        if (index === 0) return value;
        if (operation === 'add') return total + value;
        if (operation === 'sub') return total - value;
        if (operation === 'mul') return total * value;
        return value === 0 ? Number.NaN : total / value;
      });
      if (!Number.isFinite(result)) return null;
      if (operation === 'div' && !Number.isInteger(result) && !config.remainder) return null;
      if (result < 0 || result > config.range.max) return null;

      // Übertrag ja/nein wie eingestellt (nur bei Addition sicher prüfbar).
      if (operation === 'add') {
        let incoming = 0;
        let hasCarry = false;
        for (let place = 1; place <= config.range.max; place *= 10) {
          const sum = values.reduce(
            (total, value) => total + (Math.floor(value / place) % 10),
            incoming,
          );
          incoming = Math.floor(sum / 10);
          hasCarry ||= incoming > 0;
        }
        if (config.carry !== hasCarry) return null;
      }
      return { values, result };
    }, 'Mit diesen Vorgaben lässt sich keine schriftliche Rechnung bilden');

    const places = placesNeeded([...task.values, Math.floor(task.result)]);
    const cells: Cell[] = [{ slot: 'operator', value: OPERATOR_SIGN[operation], role: 'given' }];

    task.values.forEach((value, row) => {
      digitsOf(value, places).forEach((digit, place) => {
        if (digit < 0) return;
        cells.push({ slot: `a${row}.d${place}`, value: digit, role: 'given' });
      });
    });

    const whole = Math.floor(task.result);
    digitsOf(whole, places).forEach((digit, place) => {
      if (digit < 0) return;
      cells.push({ slot: `r.d${place}`, value: digit, role: 'solution' });
    });

    if (config.carry && operation === 'add') {
      // Überträge Stelle für Stelle von rechts nach links.
      let carry = 0;
      for (let place = places - 1; place >= 0; place -= 1) {
        const sum =
          task.values.reduce(
            (total, value) => total + Math.max(0, digitsOf(value, places)[place] ?? 0),
            0,
          ) + carry;
        carry = Math.floor(sum / 10);
        if (carry > 0 && place > 0) {
          cells.push({ slot: `c.d${place - 1}`, value: carry, role: 'solution' });
        }
      }
    }

    if (operation === 'div' && config.remainder) {
      const remainder = task.values.reduce((total, value, index) =>
        index === 0 ? value : total % value,
      );
      cells.push({ slot: 'r.remainder', value: remainder, role: 'solution' });
    }
    return cells;
  },

  validate(config) {
    const problems = checkBaseConfig(config);
    if (config.operands < 2) {
      problems.push(warn('operands', 'Es braucht mindestens zwei Zahlen.'));
    }
    if (config.operation !== 'add' && config.operands > 2) {
      problems.push(
        warn('operands', 'Mehr als zwei Zahlen sind nur bei der Addition üblich.', 'hint'),
      );
    }
    if (config.range.max < 100) {
      problems.push(warn('range.max', 'Schriftliches Rechnen beginnt sinnvoll ab 100.', 'hint'));
    }
    return problems;
  },
};

// ---------------------------------------------------------------------------
// Halbschriftliches Rechnen
// ---------------------------------------------------------------------------

export type PartialWrittenConfig = BaseTaskConfig & {
  operation?: 'add' | 'sub';
  /** Rechenzeichen im Rechenweg vorgeben (Anhang C). */
  showSigns?: boolean;
  [key: string]: unknown;
};

/**
 * Halbschriftliches Rechnen: stellenweise zerlegen und zusammenfassen.
 * Slots: `task.first`, `task.operator`, `task.second`, `task.result`,
 * `s{index}.text` für die Rechenschritte.
 */
export const partialWrittenMethodGenerator: TaskGenerator<PartialWrittenConfig> = {
  kind: 'partialWrittenMethod',
  version: '1.0.0',

  generate(config, rng): Cell[] {
    const operation = config.operation ?? 'add';
    const task = attempt(() => {
      const first = drawNumber(rng, {
        range: { min: Math.max(config.range.min, 11), max: config.range.max },
        allowZero: false,
      });
      const second = drawNumber(rng, {
        range: {
          min: 11,
          max: Math.max(11, operation === 'add' ? config.range.max - first : first - 1),
        },
        allowZero: false,
      });
      const result = operation === 'add' ? first + second : first - second;
      return result >= 0 && result <= config.range.max ? { first, second, result } : null;
    }, 'Mit diesem Zahlenraum lässt sich keine halbschriftliche Aufgabe bilden');

    const tens = Math.floor(task.second / 10) * 10;
    const ones = task.second % 10;
    const middle = operation === 'add' ? task.first + tens : task.first - tens;
    const sign = operation === 'add' ? '+' : '−';

    const steps = [
      `${task.first} ${sign} ${tens} = ${middle}`,
      `${middle} ${sign} ${ones} = ${task.result}`,
    ];

    return [
      { slot: 'task.first', value: task.first, role: 'given' },
      { slot: 'task.operator', value: sign, role: 'given' },
      { slot: 'task.second', value: task.second, role: 'given' },
      ...steps.map((text, index) => ({
        slot: `s${index}.text`,
        value: config.showSigns ? text : text.replace(/=.*/u, '='),
        role: 'solution' as const,
      })),
      { slot: 'task.result', value: task.result, role: 'solution' },
    ];
  },

  validate(config) {
    const problems = checkBaseConfig(config);
    if (config.range.max < 30) {
      problems.push(warn('range.max', 'Halbschriftliches Rechnen braucht mindestens Zehner.'));
    }
    return problems;
  },
};

// ---------------------------------------------------------------------------
// Zerlegungsaufgabe (Rechnen über den Zehner)
// ---------------------------------------------------------------------------

export type DecompositionConfig = BaseTaskConfig & {
  /** Über welchen Übergang gerechnet wird. */
  crossing?: 10 | 100 | 1000;
  /** Anzahl der Aufgaben. */
  count?: number;
  operation?: 'add' | 'sub';
  [key: string]: unknown;
};

/**
 * Zerlegungsaufgabe: Der zweite Summand wird am Zehner (Hunderter, Tausender)
 * zerlegt. Slots je Zeile: `r{i}.first`, `r{i}.second`, `r{i}.partA`,
 * `r{i}.partB`, `r{i}.middle`, `r{i}.result`.
 */
export const decompositionGenerator: TaskGenerator<DecompositionConfig> = {
  kind: 'decomposition',
  version: '1.0.0',

  generate(config, rng, capacity: Capacity): Cell[] {
    const crossing = config.crossing ?? 10;
    const operation = config.operation ?? 'add';
    const count = Math.max(1, Math.min(config.count ?? fitCount(capacity, 14), 12));

    const cells: Cell[] = [];
    for (let row = 0; row < count; row += 1) {
      const task = attempt(() => {
        const first = drawNumber(rng, {
          range: { min: Math.max(config.range.min, 1), max: config.range.max },
          allowZero: false,
        });
        const rest = operation === 'add' ? crossing - (first % crossing) : first % crossing;
        if (rest === 0 || rest === crossing) return null;
        const second = rest + rng.int(1, Math.max(1, crossing - 1));
        const result = operation === 'add' ? first + second : first - second;
        if (result < 0 || result > config.range.max) return null;
        return { first, second, partA: rest, partB: second - rest, result };
      }, 'Mit diesen Vorgaben lässt sich keine Zerlegungsaufgabe bilden');

      const middle = operation === 'add' ? task.first + task.partA : task.first - task.partA;
      cells.push(
        { slot: `r${row}.first`, value: task.first, role: 'given' },
        { slot: `r${row}.operator`, value: operation === 'add' ? '+' : '−', role: 'given' },
        { slot: `r${row}.second`, value: task.second, role: 'given' },
        { slot: `r${row}.partA`, value: task.partA, role: 'solution' },
        { slot: `r${row}.partB`, value: task.partB, role: 'solution' },
        { slot: `r${row}.middle`, value: middle, role: 'solution' },
        { slot: `r${row}.result`, value: task.result, role: 'solution' },
      );
    }
    return cells;
  },

  validate(config) {
    const problems = checkBaseConfig(config);
    const crossing = config.crossing ?? 10;
    if (![10, 100, 1000].includes(crossing)) {
      problems.push(warn('crossing', 'Übergänge gibt es am Zehner, Hunderter oder Tausender.'));
    }
    if (config.range.max < crossing) {
      problems.push(warn('range.max', 'Der Zahlenraum ist für diesen Übergang zu klein.'));
    }
    return problems;
  },
};

// ---------------------------------------------------------------------------
// Vergleichsaufgabe
// ---------------------------------------------------------------------------

export type ComparisonConfig = BaseTaskConfig & {
  /** Auch „=“ zulassen (Anhang C). */
  allowEqual?: boolean;
  count?: number;
  /** Auf beiden Seiten rechnen statt nur Zahlen zu vergleichen. */
  withTasks?: boolean;
  [key: string]: unknown;
};

/**
 * Vergleichsaufgabe: `<`, `>` und optional `=`. Slots je Zeile:
 * `r{i}.left`, `r{i}.sign`, `r{i}.right`.
 */
export const comparisonGenerator: TaskGenerator<ComparisonConfig> = {
  kind: 'comparison',
  version: '1.0.0',

  generate(config, rng, capacity: Capacity): Cell[] {
    const count = Math.max(1, Math.min(config.count ?? fitCount(capacity, 10), 20));
    const allowEqual = config.allowEqual === true;
    const cells: Cell[] = [];

    // Gleichmäßig verteilen: erst die Zeichen festlegen, dann passende Zahlen.
    const signs = rng.shuffle(
      Array.from({ length: count }, (_, index) =>
        allowEqual ? ['<', '>', '='][index % 3]! : ['<', '>'][index % 2]!,
      ),
    );

    signs.forEach((sign, row) => {
      const pair = attempt(() => {
        const left = drawNumber(rng, { range: config.range, allowZero: config.allowZero === true });
        const right = drawNumber(rng, {
          range: config.range,
          allowZero: config.allowZero === true,
        });
        if (sign === '=') return { left, right: left };
        if (sign === '<' && left < right) return { left, right };
        if (sign === '>' && left > right) return { left, right };
        return null;
      }, 'Mit diesem Zahlenraum lässt sich kein Vergleich bilden');

      if (config.withTasks) {
        const split = rng.int(1, Math.max(1, pair.left - 1));
        cells.push(
          { slot: `r${row}.left`, value: `${split} + ${pair.left - split}`, role: 'given' },
          { slot: `r${row}.sign`, value: sign, role: 'solution' },
          { slot: `r${row}.right`, value: pair.right, role: 'given' },
        );
        return;
      }
      cells.push(
        { slot: `r${row}.left`, value: pair.left, role: 'given' },
        { slot: `r${row}.sign`, value: sign, role: 'solution' },
        { slot: `r${row}.right`, value: pair.right, role: 'given' },
      );
    });
    return cells;
  },

  validate(config) {
    const problems = checkBaseConfig(config);
    if (config.range.max === config.range.min && !config.allowEqual) {
      problems.push(warn('range', 'Mit nur einer Zahl lässt sich nichts vergleichen.'));
    }
    return problems;
  },
};
