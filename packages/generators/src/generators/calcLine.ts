import type { CalcLineConfig } from '@abgen/model';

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
    return position + delta > boundary ? [boundary - position, position + delta - boundary] : [delta];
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
    const pieces =
      strategy === 'tensStop' && unit < 100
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
  const second =
    config.second && seconds.includes(config.second) ? config.second : seconds[0]!;
  const strategies = allowedStrategies(second, operations);
  const strategy =
    config.strategy && strategies.includes(config.strategy) ? config.strategy : strategies[0]!;
  return { ...config, operations, second, strategy, arcs: config.arcs ?? 'given' };
}
