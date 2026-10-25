import type { BaseTaskConfig, Cell, ClockConfig } from '@abgen/model';
import type { Capacity, TaskGenerator } from '../contract.js';
import { attempt, checkBaseConfig, drawNumber, warn } from '../blocks.js';

/**
 * Zahlvorstellung und Größen (Phase 6.1, Anhang C): Punktefelder,
 * Hundertertafel, Zahlenstrahl und Uhr.
 */

// ---------------------------------------------------------------------------
// Zehner-, Zwanziger- und Hunderterfeld
// ---------------------------------------------------------------------------

export type FrameKind = 'tenFrame' | 'twentyFrame' | 'hundredFrame';

export type FrameConfig = BaseTaskConfig & {
  /** Addition (zwei Farben) oder Subtraktion (durchstreichen). */
  operation?: 'add' | 'sub';
  [key: string]: unknown;
};

/** Anzahl der Punkte eines Feldes. */
export const FRAME_SIZE: Record<FrameKind, { cols: number; rows: number }> = {
  tenFrame: { cols: 5, rows: 2 },
  twentyFrame: { cols: 10, rows: 2 },
  hundredFrame: { cols: 10, rows: 10 },
};

/**
 * Punktefeld: Die Punkte zeigen eine Aufgabe. Slots: `p{index}` für jeden
 * Punkt (Wert `a`, `b`, `x` oder `null`) sowie `task.first`, `task.operator`,
 * `task.second` und `task.result`.
 *
 * - `operation: 'add'` färbt die ersten Punkte in Farbe a, die zweiten in b.
 * - `operation: 'sub'` streicht die abgezogenen Punkte durch.
 */
export function frameGenerator(kind: FrameKind): TaskGenerator<FrameConfig> {
  const size = FRAME_SIZE[kind];
  const capacityOfField = size.cols * size.rows;

  return {
    kind,
    version: '1.0.0',

    generate(config, rng): Cell[] {
      const operation = config.operation ?? 'add';
      const taskType = config.taskType ?? 'dots';
      const max = Math.min(config.range.max, capacityOfField);

      const task = attempt(() => {
        if (operation === 'add') {
          const first = drawNumber(rng, {
            range: { min: Math.max(1, config.range.min), max: Math.max(1, max - 1) },
            allowZero: config.allowZero === true,
          });
          const second = rng.int(1, Math.max(1, max - first));
          return { first, second, result: first + second };
        }
        const result = drawNumber(rng, {
          range: { min: Math.max(2, config.range.min), max: Math.max(2, max) },
          allowZero: false,
        });
        const second = rng.int(1, result - 1);
        return { first: result, second, result: result - second };
      }, 'Mit diesem Zahlenraum passt keine Aufgabe in das Feld');

      const cells: Cell[] = [];
      const filled = operation === 'add' ? task.first + task.second : task.first;
      for (let index = 0; index < capacityOfField; index += 1) {
        const value =
          index >= filled
            ? null
            : operation === 'add'
              ? index < task.first
                ? 'a'
                : 'b'
              : index >= task.first - task.second
                ? 'x'
                : 'a';
        cells.push({
          slot: `p${index}`,
          value,
          // „task“: die Punkte sind gesucht, sonst zeigen sie die Aufgabe.
          role: taskType === 'task' ? 'solution' : 'given',
        });
      }

      const shown = taskType === 'task' ? 'given' : 'solution';
      cells.push(
        { slot: 'task.first', value: task.first, role: shown },
        { slot: 'task.operator', value: operation === 'add' ? '+' : '−', role: 'given' },
        { slot: 'task.second', value: task.second, role: shown },
        { slot: 'task.result', value: task.result, role: 'solution' },
      );
      return cells;
    },

    validate(config) {
      const problems = checkBaseConfig(config);
      if (config.range.max > capacityOfField) {
        problems.push(
          warn('range.max', `In dieses Feld passen höchstens ${capacityOfField} Punkte.`, 'hint'),
        );
      }
      return problems;
    },
  };
}

export const tenFrameGenerator = frameGenerator('tenFrame');
export const twentyFrameGenerator = frameGenerator('twentyFrame');
export const hundredFrameGenerator = frameGenerator('hundredFrame');

// ---------------------------------------------------------------------------
// Hundertertafel
// ---------------------------------------------------------------------------

export type HundredChartConfig = BaseTaskConfig & {
  /** Erste Zahl oben links (auch 101 für die Tausendertafel). */
  start?: number;
  /** Ausschnitt in Zeilen und Spalten. */
  rows?: number;
  cols?: number;
  /** Welche Zahlen stehen da: zufällig, ganze Zeile, Spalte oder Diagonale. */
  visible?: 'random' | 'row' | 'col' | 'diagonal';
  /** Anzahl sichtbarer Zahlen bei `visible: 'random'`. */
  visibleCount?: number;
  [key: string]: unknown;
};

/** Hundertertafel: Slots `c{row}_{col}`; Zahlen laufen zeilenweise. */
export const hundredChartGenerator: TaskGenerator<HundredChartConfig> = {
  kind: 'hundredChart',
  version: '1.0.0',

  generate(config, rng): Cell[] {
    const rows = Math.max(1, Math.min(10, config.rows ?? 10));
    const cols = Math.max(1, Math.min(10, config.cols ?? 10));
    const start = config.start ?? 1;
    const visible = config.visible ?? 'random';
    const count = Math.max(
      1,
      Math.min(rows * cols, config.visibleCount ?? Math.round((rows * cols) / 4)),
    );

    const chosen = new Set<string>();
    if (visible === 'row') {
      const row = rng.int(0, rows - 1);
      for (let col = 0; col < cols; col += 1) chosen.add(`${row}_${col}`);
    } else if (visible === 'col') {
      const col = rng.int(0, cols - 1);
      for (let row = 0; row < rows; row += 1) chosen.add(`${row}_${col}`);
    } else if (visible === 'diagonal') {
      for (let index = 0; index < Math.min(rows, cols); index += 1) chosen.add(`${index}_${index}`);
    } else {
      const all: string[] = [];
      for (let row = 0; row < rows; row += 1) {
        for (let col = 0; col < cols; col += 1) all.push(`${row}_${col}`);
      }
      for (const key of rng.shuffle(all).slice(0, count)) chosen.add(key);
    }

    const cells: Cell[] = [];
    for (let row = 0; row < rows; row += 1) {
      for (let col = 0; col < cols; col += 1) {
        cells.push({
          slot: `c${row}_${col}`,
          value: start + row * 10 + col,
          role: chosen.has(`${row}_${col}`) ? 'given' : 'solution',
        });
      }
    }
    return cells;
  },

  validate(config) {
    const problems = checkBaseConfig(config);
    if ((config.start ?? 1) < 0) {
      problems.push(warn('start', 'Die Starzahl darf nicht negativ sein.'));
    }
    return problems;
  },
};

// ---------------------------------------------------------------------------
// Zahlenstrahl
// ---------------------------------------------------------------------------

export type NumberLineConfig = BaseTaskConfig & {
  /** Abstand der Striche. */
  step?: number;
  /** Jeder wievielte Strich ist hoch und beschriftet. */
  labelEvery?: number;
  /** Kästchen an den gesuchten Strichen. */
  boxes?: boolean;
  /** Sprungbögen: Anzahl der Sprünge (Phase 6.1). */
  jumps?: number;
  /** Weite eines Sprungs; ohne Angabe würfelt der Generator sie. */
  jumpWidth?: number;
  [key: string]: unknown;
};

/**
 * Zahlenstrahl: Slots `t{index}` für die Striche (Wert = Zahl) und
 * `j{index}` für Sprungbögen (Wert = `von→nach`).
 */
export const numberLineGenerator: TaskGenerator<NumberLineConfig> = {
  kind: 'numberLine',
  version: '1.0.0',

  generate(config, rng, _capacity: Capacity): Cell[] {
    const step = Math.max(1, config.step ?? 1);
    const labelEvery = Math.max(1, config.labelEvery ?? 5);
    const ticks = Math.floor((config.range.max - config.range.min) / step) + 1;
    const taskType = config.taskType ?? 'labels';

    const cells: Cell[] = [];
    // Gesuchte Striche: bei „labels“ ein Teil der beschrifteten Stellen.
    const askable = Array.from({ length: ticks }, (_, index) => index).filter(
      (index) => index % labelEvery === 0 && index !== 0 && index !== ticks - 1,
    );
    const asked = new Set(
      rng.shuffle(askable).slice(0, Math.max(1, Math.ceil(askable.length / 2))),
    );

    for (let index = 0; index < ticks; index += 1) {
      const value = config.range.min + index * step;
      const labelled = index % labelEvery === 0;
      if (!labelled) {
        cells.push({ slot: `t${index}`, value: null, role: 'blank' });
        continue;
      }
      cells.push({
        slot: `t${index}`,
        value,
        role: taskType === 'labels' && asked.has(index) ? 'solution' : 'given',
        ...(config.boxes && asked.has(index) ? { style: { border: 'box' as const } } : {}),
      });
    }

    const jumps = Math.max(0, Math.min(6, config.jumps ?? 0));
    if (jumps > 0) {
      const width =
        config.jumpWidth ??
        Math.max(step, Math.round((config.range.max - config.range.min) / (jumps + 2)));
      let position = config.range.min;
      for (let index = 0; index < jumps; index += 1) {
        const next = Math.min(config.range.max, position + width);
        cells.push({
          slot: `j${index}`,
          value: `${position}→${next}`,
          role: taskType === 'jumps' ? 'solution' : 'given',
        });
        position = next;
      }
    }
    return cells;
  },

  validate(config) {
    const problems = checkBaseConfig(config);
    const step = config.step ?? 1;
    if (step <= 0) problems.push(warn('step', 'Die Schrittweite muss größer als 0 sein.'));
    if ((config.range.max - config.range.min) / Math.max(step, 1) > 200) {
      problems.push(warn('step', 'So viele Striche passen nicht auf den Zahlenstrahl.'));
    }
    return problems;
  },
};

// ---------------------------------------------------------------------------
// Uhr
// ---------------------------------------------------------------------------

/** Erlaubte Minutenwerte je Einschränkung (Anhang C). */
export function allowedMinutes(restrict: ClockConfig['restrict']): number[] {
  switch (restrict) {
    case 'full':
      return [0];
    case 'half':
      return [0, 30];
    case 'quarter':
      return [0, 15, 30, 45];
    case '5min':
      return Array.from({ length: 12 }, (_, index) => index * 5);
    default:
      return Array.from({ length: 60 }, (_, index) => index);
  }
}

export function formatTime(hour: number, minute: number): string {
  return `${hour}:${String(minute).padStart(2, '0')}`;
}

/**
 * Uhr: Slots `t{index}.hour`, `t{index}.minute` und `t{index}.text`.
 * `given: 'hands'` zeichnet die Zeiger und sucht die Uhrzeit, `given: 'text'`
 * gibt die Uhrzeit vor und sucht die Zeiger.
 */
export const clockGenerator: TaskGenerator<ClockConfig> = {
  kind: 'clock',
  version: '1.0.0',

  generate(config, rng): Cell[] {
    const minutes = allowedMinutes(config.restrict);
    const count = config.twoTimes ? 2 : 1;
    const cells: Cell[] = [];

    for (let index = 0; index < count; index += 1) {
      const hour = rng.int(1, 12);
      const minute = rng.pick(minutes);
      const handsGiven = config.given === 'hands';
      cells.push(
        { slot: `t${index}.hour`, value: hour, role: handsGiven ? 'given' : 'solution' },
        { slot: `t${index}.minute`, value: minute, role: handsGiven ? 'given' : 'solution' },
        {
          slot: `t${index}.text`,
          value: formatTime(hour, minute),
          role: handsGiven ? 'solution' : 'given',
        },
      );
    }
    return cells;
  },

  validate(config) {
    const problems = checkBaseConfig(config);
    if (allowedMinutes(config.restrict).length === 0) {
      problems.push(warn('restrict', 'Diese Einschränkung lässt keine Uhrzeit zu.'));
    }
    return problems;
  },
};
