import type { BaseTaskConfig, Cell } from '@abgen/model';
import type { TaskGenerator } from '../contract.js';
import type { Rng } from '../rng.js';
import { attempt, checkBaseConfig, drawNumber, warn } from '../blocks.js';
import { applyOperator, OPERATOR_SIGN } from './structures.js';

/**
 * Die restlichen Mathematikfelder (Phase 8.1, Anhang C): magisches Quadrat,
 * Operatorfeld, Rechenrad, Mal-Tabelle mit Summen und Geobrett.
 */

type Operation = 'add' | 'sub' | 'mul' | 'div';

// ---------------------------------------------------------------------------
// Magisches Quadrat
// ---------------------------------------------------------------------------

export type MagicSquareConfig = BaseTaskConfig & {
  /** Kantenlänge: 3 oder 5 (Anhang C). */
  size?: 3 | 5;
  /** Wie viele Felder sichtbar bleiben. */
  givenCount?: number;
  [key: string]: unknown;
};

/** Magisches Quadrat der Kantenlänge n (ungerade) nach der Siamesischen Methode. */
export function magicSquare(size: number, start = 1, step = 1): number[][] {
  const square = Array.from({ length: size }, () => Array.from({ length: size }, () => 0));
  let row = 0;
  let col = Math.floor(size / 2);
  for (let index = 0; index < size * size; index += 1) {
    square[row]![col] = start + index * step;
    const nextRow = (row - 1 + size) % size;
    const nextCol = (col + 1) % size;
    if (square[nextRow]![nextCol] !== 0) {
      row = (row + 1) % size;
    } else {
      row = nextRow;
      col = nextCol;
    }
  }
  return square;
}

/** Zeilen-, Spalten- und Diagonalensumme eines magischen Quadrats. */
export function magicSum(square: number[][]): number {
  return square[0]!.reduce((total, value) => total + value, 0);
}

/**
 * Magisches Quadrat: Slots `c{row}_{col}` sowie `sum` mit der Zauberzahl.
 */
export const magicSquareGenerator: TaskGenerator<MagicSquareConfig> = {
  kind: 'magicSquare',
  version: '1.0.0',

  generate(config, rng): Cell[] {
    const size = config.size === 5 ? 5 : 3;
    const step = Math.max(1, Math.round(config.range.max / (size * size * 2)) || 1);
    const start = drawNumber(rng, {
      range: {
        min: Math.max(1, config.range.min),
        max: Math.max(1, Math.floor(config.range.max / (size * size))),
      },
      allowZero: false,
    });
    const square = magicSquare(size, start, step);

    const total = size * size;
    const given = Math.max(1, Math.min(total - 1, config.givenCount ?? Math.ceil(total / 2)));
    const shown = new Set(
      rng.shuffle(Array.from({ length: total }, (_, index) => index)).slice(0, given),
    );

    const cells: Cell[] = [{ slot: 'sum', value: magicSum(square), role: 'given' }];
    square.forEach((row, rowIndex) => {
      row.forEach((value, colIndex) => {
        const index = rowIndex * size + colIndex;
        cells.push({
          slot: `c${rowIndex}_${colIndex}`,
          value,
          role: shown.has(index) ? 'given' : 'solution',
        });
      });
    });
    return cells;
  },

  validate(config) {
    const problems = checkBaseConfig(config);
    if (config.size !== undefined && config.size !== 3 && config.size !== 5) {
      problems.push(warn('size', 'Magische Quadrate gibt es hier mit 3 × 3 oder 5 × 5.'));
    }
    return problems;
  },
};

// ---------------------------------------------------------------------------
// Operatorfeld
// ---------------------------------------------------------------------------

export type OperatorWheelConfig = BaseTaskConfig & {
  operation?: Operation;
  /** Zahl in der Mitte zeigen (Anhang C: mit/ohne Zentrum). */
  withCenter?: boolean;
  /** Anzahl der Strahlen. */
  spokes?: number;
  [key: string]: unknown;
};

/**
 * Operatorfeld: In der Mitte steht der Operator, außen die Zahlen und ihre
 * Ergebnisse. Slots: `center`, `in{i}` und `out{i}`.
 */
export const operatorWheelGenerator: TaskGenerator<OperatorWheelConfig> = {
  kind: 'operatorWheel',
  version: '1.0.0',

  generate(config, rng): Cell[] {
    const operation = (config.operation as Operation) ?? 'add';
    const spokes = Math.max(3, Math.min(10, config.spokes ?? 6));

    const task = attempt(() => {
      const operand =
        operation === 'mul' || operation === 'div'
          ? rng.int(2, Math.max(2, Math.min(10, Math.floor(Math.sqrt(config.range.max)))))
          : rng.int(1, Math.max(1, Math.round(config.range.max / 4)));
      const inputs: number[] = [];
      for (let index = 0; index < spokes; index += 1) {
        const value = drawNumber(rng, {
          range: { min: config.range.min, max: config.range.max },
          allowZero: config.allowZero === true,
        });
        const result = applyOperator(value, operation, operand);
        if (!Number.isInteger(result) || result < 0 || result > config.range.max) return null;
        inputs.push(value);
      }
      return { operand, inputs };
    }, 'Mit diesen Vorgaben lässt sich kein Operatorfeld bilden');

    const cells: Cell[] = [
      {
        slot: 'center',
        value: `${OPERATOR_SIGN[operation]}${task.operand}`,
        role: config.withCenter === false ? 'solution' : 'given',
      },
    ];
    task.inputs.forEach((value, index) => {
      cells.push({ slot: `in${index}`, value, role: 'given' });
      cells.push({
        slot: `out${index}`,
        value: applyOperator(value, operation, task.operand),
        role: 'solution',
      });
    });
    return cells;
  },

  validate(config) {
    return checkBaseConfig(config);
  },
};

// ---------------------------------------------------------------------------
// Rechenrad
// ---------------------------------------------------------------------------

export type CalcWheelConfig = BaseTaskConfig & {
  /** Anzahl der Ringe (2 oder 3). */
  rings?: number;
  /** Segmente je Ring. */
  segments?: number;
  operation?: 'add' | 'mul';
  /** Lücken ringweise oder abwechselnd (Anhang C). */
  gaps?: 'ring' | 'alternating';
  [key: string]: unknown;
};

/**
 * Rechenrad: Der innere Ring enthält die Startzahlen, jeder weitere Ring
 * rechnet mit dem Operator des Rings weiter. Slots: `r{ring}s{segment}` und
 * `op{ring}` für den Operator zwischen Ring und Ring.
 */
export const calcWheelGenerator: TaskGenerator<CalcWheelConfig> = {
  kind: 'calcWheel',
  version: '1.0.0',

  generate(config, rng): Cell[] {
    const rings = Math.max(2, Math.min(3, config.rings ?? 2));
    const segments = Math.max(3, Math.min(12, config.segments ?? 6));
    const operation = config.operation ?? 'add';
    const gaps = config.gaps ?? 'ring';

    const wheel = attempt(() => {
      const operands = Array.from({ length: rings - 1 }, () =>
        operation === 'add'
          ? rng.int(1, Math.max(1, Math.round(config.range.max / 4)))
          : rng.int(2, 5),
      );
      const values: number[][] = [
        Array.from({ length: segments }, () =>
          drawNumber(rng, {
            range: {
              min: config.range.min,
              max: Math.max(
                config.range.min + 1,
                Math.floor(config.range.max / (operation === 'mul' ? 4 : 2)),
              ),
            },
            allowZero: config.allowZero === true,
          }),
        ),
      ];
      for (let ring = 1; ring < rings; ring += 1) {
        const previous = values[ring - 1]!;
        const operand = operands[ring - 1]!;
        const next = previous.map((value) =>
          operation === 'add' ? value + operand : value * operand,
        );
        if (next.some((value) => value > config.range.max)) return null;
        values.push(next);
      }
      return { values, operands };
    }, 'Mit diesen Vorgaben lässt sich kein Rechenrad bilden');

    const cells: Cell[] = [];
    wheel.operands.forEach((operand, index) => {
      cells.push({
        slot: `op${index}`,
        value: `${operation === 'add' ? '+' : '·'}${operand}`,
        role: 'given',
      });
    });
    wheel.values.forEach((ring, ringIndex) => {
      ring.forEach((value, segment) => {
        // Ringweise: der innere Ring steht, die äußeren sind gesucht.
        const given = gaps === 'ring' ? ringIndex === 0 : (ringIndex + segment) % 2 === 0;
        cells.push({
          slot: `r${ringIndex}s${segment}`,
          value,
          role: given ? 'given' : 'solution',
        });
      });
    });
    return cells;
  },

  validate(config) {
    const problems = checkBaseConfig(config);
    if ((config.segments ?? 6) < 3) {
      problems.push(warn('segments', 'Ein Rechenrad braucht mindestens drei Segmente.'));
    }
    return problems;
  },
};

// ---------------------------------------------------------------------------
// Mal-Tabelle mit Summen
// ---------------------------------------------------------------------------

export type MultiplicationGridConfig = BaseTaskConfig & {
  rows?: number;
  cols?: number;
  /** Drei Stufen: leicht (Faktoren stehen), mittel, schwer (Kontrollzahl). */
  level?: 'easy' | 'medium' | 'hard';
  [key: string]: unknown;
};

/**
 * Mal-Tabelle mit Summen: Faktoren am Rand, im Inneren die Produkte, rechts
 * und unten die Summen, in der Ecke die Kontrollzahl. Slots: `f.r{i}`,
 * `f.c{j}`, `c{i}_{j}`, `s.r{i}`, `s.c{j}` und `check`.
 */
export const multiplicationGridGenerator: TaskGenerator<MultiplicationGridConfig> = {
  kind: 'multiplicationGrid',
  version: '1.0.0',

  generate(config, rng): Cell[] {
    const rows = Math.max(2, Math.min(5, config.rows ?? 3));
    const cols = Math.max(2, Math.min(5, config.cols ?? 3));
    const level = config.level ?? 'medium';
    const maxFactor = Math.max(2, Math.min(10, Math.floor(Math.sqrt(config.range.max))));

    const left = Array.from({ length: rows }, () => rng.int(2, maxFactor));
    const top = Array.from({ length: cols }, () => rng.int(2, maxFactor));
    const products = left.map((a) => top.map((b) => a * b));
    const rowSums = products.map((row) => row.reduce((sum, value) => sum + value, 0));
    const colSums = top.map((_, col) => products.reduce((sum, row) => sum + row[col]!, 0));
    const check = rowSums.reduce((sum, value) => sum + value, 0);

    const factorRole = level === 'easy' ? 'given' : ('given' as const);
    const productRole = level === 'easy' ? ('given' as const) : ('solution' as const);

    const cells: Cell[] = [
      {
        slot: 'check',
        value: check,
        role: level === 'hard' ? 'solution' : 'given',
      },
    ];
    left.forEach((value, index) => {
      cells.push({ slot: `f.r${index}`, value, role: factorRole });
      cells.push({
        slot: `s.r${index}`,
        value: rowSums[index]!,
        role: level === 'easy' ? 'solution' : 'solution',
      });
    });
    top.forEach((value, index) => {
      cells.push({ slot: `f.c${index}`, value, role: factorRole });
      cells.push({ slot: `s.c${index}`, value: colSums[index]!, role: 'solution' });
    });
    products.forEach((row, rowIndex) => {
      row.forEach((value, colIndex) => {
        cells.push({ slot: `c${rowIndex}_${colIndex}`, value, role: productRole });
      });
    });
    return cells;
  },

  validate(config) {
    const problems = checkBaseConfig(config);
    if (config.range.max < 20) {
      problems.push(warn('range.max', 'Für eine Mal-Tabelle ist der Zahlenraum zu klein.'));
    }
    return problems;
  },
};

// ---------------------------------------------------------------------------
// Geobrett
// ---------------------------------------------------------------------------

export type GeoboardTaskType =
  'mirror' | 'axis' | 'rotate' | 'rightAngles' | 'parallels' | 'area' | 'perimeter' | 'coordinates';

export type GeoboardConfig = BaseTaskConfig & {
  /** Nagelraster, z. B. 5 × 5. */
  pins?: number;
  taskType: string;
  [key: string]: unknown;
};

export interface Point {
  x: number;
  y: number;
}

/** Fläche eines Gitterpolygons (Schuhformel). */
export function polygonArea(points: Point[]): number {
  let total = 0;
  for (let index = 0; index < points.length; index += 1) {
    const a = points[index]!;
    const b = points[(index + 1) % points.length]!;
    total += a.x * b.y - b.x * a.y;
  }
  return Math.abs(total) / 2;
}

/** Umfang eines Gitterpolygons. */
export function polygonPerimeter(points: Point[]): number {
  let total = 0;
  for (let index = 0; index < points.length; index += 1) {
    const a = points[index]!;
    const b = points[(index + 1) % points.length]!;
    total += Math.hypot(b.x - a.x, b.y - a.y);
  }
  return Math.round(total * 100) / 100;
}

/** Zufälliges, einfaches Gummiband (Rechteck oder Dreieck). */
function band(rng: Rng, pins: number): Point[] {
  const left = rng.int(0, pins - 3);
  const top = rng.int(0, pins - 3);
  const width = rng.int(1, pins - 1 - left);
  const height = rng.int(1, pins - 1 - top);
  if (rng.chance(0.4)) {
    return [
      { x: left, y: top },
      { x: left + width, y: top },
      { x: left, y: top + height },
    ];
  }
  return [
    { x: left, y: top },
    { x: left + width, y: top },
    { x: left + width, y: top + height },
    { x: left, y: top + height },
  ];
}

/**
 * Geobrett: Slots `p{i}` für die Punkte des Gummibands (Wert `x,y`),
 * `axis` für die Spiegelachse sowie `answer` für Fläche, Umfang oder Anzahl.
 */
export const geoboardGenerator: TaskGenerator<GeoboardConfig> = {
  kind: 'geoboard',
  version: '1.0.0',

  generate(config, rng): Cell[] {
    const pins = Math.max(3, Math.min(10, config.pins ?? 5));
    const taskType = (config.taskType as GeoboardTaskType) ?? 'area';
    const points = band(rng, pins);

    const cells: Cell[] = points.map((point, index) => ({
      slot: `p${index}`,
      value: `${point.x},${point.y}`,
      role: 'given',
    }));
    cells.push({ slot: 'pins', value: pins, role: 'given' });

    switch (taskType) {
      case 'area':
        cells.push({ slot: 'answer', value: polygonArea(points), role: 'solution' });
        break;
      case 'perimeter':
        cells.push({ slot: 'answer', value: polygonPerimeter(points), role: 'solution' });
        break;
      case 'coordinates':
        points.forEach((point, index) => {
          cells.push({
            slot: `coord${index}`,
            value: `(${point.x}|${point.y})`,
            role: 'solution',
          });
        });
        break;
      case 'mirror':
      case 'axis': {
        const axis = rng.chance(0.5) ? 'vertical' : 'horizontal';
        cells.push({ slot: 'axis', value: axis, role: taskType === 'axis' ? 'solution' : 'given' });
        // Spiegelbild als Lösung mitgeben.
        points.forEach((point, index) => {
          const mirrored =
            axis === 'vertical'
              ? { x: pins - 1 - point.x, y: point.y }
              : { x: point.x, y: pins - 1 - point.y };
          cells.push({
            slot: `m${index}`,
            value: `${mirrored.x},${mirrored.y}`,
            role: 'solution',
          });
        });
        break;
      }
      case 'rotate':
        points.forEach((point, index) => {
          cells.push({
            slot: `m${index}`,
            value: `${pins - 1 - point.y},${point.x}`,
            role: 'solution',
          });
        });
        break;
      case 'rightAngles':
        cells.push({
          slot: 'answer',
          value: points.length === 4 ? 4 : 1,
          role: 'solution',
        });
        break;
      case 'parallels':
        cells.push({ slot: 'answer', value: points.length === 4 ? 2 : 0, role: 'solution' });
        break;
    }
    return cells;
  },

  validate(config) {
    const problems = checkBaseConfig(config);
    if ((config.pins ?? 5) < 3) {
      problems.push(warn('pins', 'Das Geobrett braucht mindestens drei Nägel je Seite.'));
    }
    return problems;
  },
};
