import type { CalcLineConfig, Cell } from '@abgen/model';
import type { Capacity, TaskGenerator } from '../contract.js';
import type { Rng } from '../rng.js';
import {
  attempt,
  checkBaseConfig,
  fitCount,
  ImpossibleConfiguration,
  hasCrossing,
  matchesCrossings,
} from '../blocks.js';

/**
 * Rechenstrich (Dezember 2026): Rechenwege für Plus und Minus als Folge von
 * Sprüngen. Der Strich hat keine Skala; die Darstellung setzt die Bögen nach
 * diesen Sprüngen.
 */

export type CalcLineStrategy = 'stepwise' | 'tensStop' | 'compensate' | 'complement';
export type CalcLineSecond = 'units' | 'tensUnits' | 'hundredsTensUnits';
export type CalcLineOperation = 'add' | 'sub';

export interface CalcLineJump {
  from: number;
  to: number;
  /** Beschriftung des Bogens, z. B. „+30“ oder „−7“ (echtes Minuszeichen). */
  label: string;
}

export interface CalcLinePath {
  start: number;
  jumps: CalcLineJump[];
  result: number;
}

const MINUS = '−';

function jumpLabel(delta: number): string {
  return delta >= 0 ? `+${delta}` : `${MINUS}${-delta}`;
}

/** Stellenteile einer Zahl von groß nach klein, ohne Nullen (238 → 200, 30, 8). */
function placeParts(value: number): { part: number; unit: number }[] {
  const parts: { part: number; unit: number }[] = [];
  for (const unit of [1000, 100, 10, 1]) {
    const digit = Math.floor(value / unit) % 10;
    if (digit !== 0) parts.push({ part: digit * unit, unit });
  }
  return parts;
}

/** Sprünge aus Beträgen mit Vorzeichen, von `start` aus. */
function chain(start: number, deltas: number[]): CalcLineJump[] {
  const jumps: CalcLineJump[] = [];
  let position = start;
  for (const delta of deltas) {
    if (delta === 0) continue;
    jumps.push({ from: position, to: position + delta, label: jumpLabel(delta) });
    position += delta;
  }
  return jumps;
}

/**
 * Teilt einen Sprung, der über die nächste Grenze (Zehner beim Einersprung,
 * Hunderter beim Zehnersprung) hinausgeht, an dieser Grenze.
 */
function stopAtBoundary(position: number, delta: number, unit: number): number[] {
  const size = unit * 10;
  if (delta > 0) {
    const boundary = Math.floor(position / size) * size + size;
    return position + delta > boundary
      ? [boundary - position, position + delta - boundary]
      : [delta];
  }
  const boundary = Math.floor((position - 1) / size) * size;
  return position + delta < boundary ? [boundary - position, position + delta - boundary] : [delta];
}

/** Rechenweg einer Aufgabe a ± b. Beim Ergänzen beginnt der Strich bei b. */
export function calcLinePath(
  a: number,
  b: number,
  operation: CalcLineOperation,
  strategy: CalcLineStrategy,
): CalcLinePath {
  const direction = operation === 'add' ? 1 : -1;
  const result = a + direction * b;

  if (strategy === 'complement' && operation === 'sub') {
    const deltas: number[] = [];
    let position = b;
    const nextTen = Math.ceil(position / 10) * 10;
    if (position % 10 !== 0 && nextTen <= a) {
      deltas.push(nextTen - position);
      position = nextTen;
    }
    const nextHundred = Math.ceil(position / 100) * 100;
    if (position % 100 !== 0 && nextHundred <= a) {
      deltas.push(nextHundred - position);
      position = nextHundred;
    }
    for (const { part } of placeParts(a - position)) {
      deltas.push(part);
      position += part;
    }
    return { start: b, jumps: chain(b, deltas), result };
  }

  if (strategy === 'compensate') {
    const rounded = Math.ceil(b / 10) * 10;
    return {
      start: a,
      jumps: chain(a, [direction * rounded, -direction * (rounded - b)]),
      result,
    };
  }

  const deltas: number[] = [];
  let position = a;
  for (const { part, unit } of placeParts(b)) {
    // Zehnerstopp: Einersprung am Zehner teilen; Zehnersprung am Hunderter nur vom
    // glatten Zehner aus – sonst entstünden holprige Teile wie −12 und −58.
    const split = unit === 1 || (unit === 10 && position % 10 === 0);
    const pieces =
      strategy === 'tensStop' && split
        ? stopAtBoundary(position, direction * part, unit)
        : [direction * part];
    for (const piece of pieces) {
      deltas.push(piece);
      position += piece;
    }
  }
  return { start: a, jumps: chain(a, deltas), result };
}

/** Welche Form der zweiten Zahl ein Zahlenraum erlaubt (Vorgabe zuerst). */
export function allowedSeconds(max: number): CalcLineSecond[] {
  if (max <= 20) return ['units'];
  if (max <= 100) return ['tensUnits', 'units'];
  return ['tensUnits', 'hundredsTensUnits'];
}

/** Welche Rechenwege zu Form und Rechenarten passen. */
export function allowedStrategies(
  second: CalcLineSecond,
  operations: readonly CalcLineOperation[],
): CalcLineStrategy[] {
  const all: CalcLineStrategy[] = ['stepwise', 'tensStop', 'compensate', 'complement'];
  return all.filter((strategy) => {
    // Bei einer einstelligen zweiten Zahl gäbe „schrittweise“ nur einen Sprung.
    if (strategy === 'stepwise' && second === 'units') return false;
    if (strategy === 'complement' && !operations.includes('sub')) return false;
    return true;
  });
}

/** Vorgaben setzen und unpassende Werte auf den ersten erlaubten ziehen. */
export function normalizeCalcLineConfig(config: CalcLineConfig): CalcLineConfig {
  const operations: CalcLineOperation[] = config.operations?.length
    ? [...config.operations]
    : ['add'];
  const seconds = allowedSeconds(config.range.max);
  const second = config.second && seconds.includes(config.second) ? config.second : seconds[0]!;
  const strategies = allowedStrategies(second, operations);
  const strategy =
    config.strategy && strategies.includes(config.strategy) ? config.strategy : strategies[0]!;
  return { ...config, operations, second, strategy, arcs: config.arcs ?? 'given' };
}

// ---------------------------------------------------------------------------
// Generator
// ---------------------------------------------------------------------------

/** Höhe einer Zeile (Gleichung, Bögen, Strich, Stationen) in mm. */
export const CALC_LINE_ROW_MM = 22;

/** Wie oft eine Aufgabe neu gezogen wird, bevor Wiederholungen erlaubt sind. */
const UNIQUE_TRIES = 200;

interface CalcLineRow {
  a: number;
  b: number;
  operation: CalcLineOperation;
  path: CalcLinePath;
}

function firstRange(max: number, operation: CalcLineOperation): [number, number] {
  if (max <= 20) return operation === 'add' ? [2, 9] : [11, Math.min(19, max)];
  if (max <= 100) return [10, Math.min(99, max)];
  return [100, Math.min(999, max)];
}

function secondRange(second: CalcLineSecond): [number, number] {
  if (second === 'units') return [2, 9];
  if (second === 'tensUnits') return [11, 99];
  return [101, 999];
}

/** Abstand der Stationen mindestens (mm) – muss zur Darstellung passen. */
const MIN_STATION_GAP = 9;
/** Breite ohne Strich: Gleichung (42 mm), Rand rechts (2 mm) und 7 mm je Seite für Beschriftungen. */
const NON_LINE_WIDTH = 58;

/** Wie viele Stationen auf den Strich eines Feldes dieser Breite passen. */
export function calcLineMaxStations(width: number): number {
  return Math.floor((width - NON_LINE_WIDTH) / MIN_STATION_GAP) + 1;
}

function drawRow(config: CalcLineConfig, rng: Rng, maxStations: number): CalcLineRow | null {
  const max = config.range.max;
  const operations = config.operations ?? ['add'];
  const second = config.second ?? 'tensUnits';
  const strategy = config.strategy ?? 'stepwise';
  const operation = rng.pick(operations);
  const [aMin, aMax] = firstRange(max, operation);
  const [bMin, bMax] = secondRange(second);
  const min = Math.max(0, config.range.min);
  if (Math.max(aMin, min) > aMax) return null;
  const a = rng.int(Math.max(aMin, min), aMax);
  const b = rng.int(bMin, bMax);
  if (b % 10 === 0) return null;
  const result = operation === 'add' ? a + b : a - b;
  if (result < min || result > max) return null;

  if (second === 'units') {
    // Einerform: immer über den Zehner, sonst gäbe es nur einen Sprung.
    if (!hasCrossing(a, b, operation, 'tens')) return null;
  } else if (!matchesCrossings(a, b, operation, config.crossing)) {
    return null;
  }

  // Plusaufgaben in einem Feld mit „Ergänzen“ werden schrittweise gelöst.
  const rowStrategy: CalcLineStrategy =
    strategy === 'complement' && operation === 'add'
      ? second === 'units'
        ? 'tensStop'
        : 'stepwise'
      : strategy;
  if (rowStrategy === 'compensate' && ![7, 8, 9].includes(b % 10)) return null;
  if (rowStrategy === 'complement' && result > max / 4) return null;

  const path = calcLinePath(a, b, operation, rowStrategy);
  if (path.jumps.length < 2 || path.jumps.length + 1 > maxStations) return null;
  // Zehnerstopp nur, wenn wirklich ein Sprung geteilt wird – sonst wäre es „schrittweise“.
  if (rowStrategy === 'tensStop' && path.jumps.length <= placeParts(b).length) return null;
  const outside = path.jumps.some((jump) => jump.to < 0 || jump.to > max);
  if (outside) return null;
  return { a, b, operation, path };
}

function rowCells(index: number, row: CalcLineRow, arcs: 'given' | 'empty'): Cell[] {
  const prefix = `r${index}`;
  const given = arcs === 'given';
  const stations = [row.path.start, ...row.path.jumps.map((jump) => jump.to)];
  return [
    { slot: `${prefix}.a`, value: row.a, role: 'given' },
    { slot: `${prefix}.op`, value: row.operation === 'add' ? '+' : MINUS, role: 'given' },
    { slot: `${prefix}.b`, value: row.b, role: 'given' },
    { slot: `${prefix}.result`, value: row.path.result, role: 'solution' },
    ...stations.map((station, k): Cell => ({
      slot: `${prefix}.s${k}`,
      value: station,
      role: given && k === 0 ? 'given' : 'solution',
    })),
    ...row.path.jumps.map((jump, k): Cell => ({
      slot: `${prefix}.j${k}`,
      value: jump.label,
      role: given ? 'given' : 'solution',
    })),
  ];
}

/**
 * Rechenstrich: je Zeile `r{i}` die Gleichung (`a`, `op`, `b`, `result`), die
 * Stationen `s{k}` (s0 = Start) und die Sprünge `j{k}` (Wert = Beschriftung).
 */
export const calcLineGenerator: TaskGenerator<CalcLineConfig> = {
  kind: 'calcLine',
  version: '1.0.0',

  generate(raw, rng, capacity: Capacity): Cell[] {
    const config = normalizeCalcLineConfig(raw);
    const count = fitCount(capacity, CALC_LINE_ROW_MM);
    const maxStations = calcLineMaxStations(capacity.width);
    if (maxStations < 3) {
      throw new ImpossibleConfiguration(
        `Das Feld ist zu schmal für einen Rechenstrich (mindestens ${NON_LINE_WIDTH + 2 * MIN_STATION_GAP} mm breit).`,
      );
    }
    const seen = new Set<string>();
    const cells: Cell[] = [];
    for (let index = 0; index < count; index += 1) {
      let tries = 0;
      const row = attempt(() => {
        const candidate = drawRow(config, rng, maxStations);
        if (!candidate) return null;
        tries += 1;
        const key = `${candidate.a}${candidate.operation}${candidate.b}`;
        if (seen.has(key) && tries < UNIQUE_TRIES) return null;
        seen.add(key);
        return candidate;
      }, `Im Zahlenraum von ${config.range.min} bis ${config.range.max} lässt sich mit diesen Einstellungen kein Rechenstrich bilden.`);
      cells.push(...rowCells(index, row, config.arcs ?? 'given'));
    }
    return cells;
  },

  validate(config) {
    // Form und Weg zieht normalizeCalcLineConfig ohnehin auf Passendes (auch das
    // Eigenschaftenfeld zeigt das an); eine Warnung bliebe sonst grundlos stehen.
    const problems = checkBaseConfig(config);
    return problems;
  },
};
