import type { Crossing, DigitPattern, NumberRange, Operation } from '@abgen/model';
import type { Rng } from './rng.js';
import type { Warning } from './contract.js';

/**
 * Gemeinsame Bausteine der Aufgabengeneratoren (Phase 3.1): Zahlenraum,
 * Rechenarten, Übergänge, Ziffernmuster und das Ziehen von Zahlen mit
 * Abbruch, statt in eine Endlosschleife zu laufen.
 */

/** Höchstzahl an Versuchen, bevor eine Konfiguration als unerfüllbar gilt. */
export const MAX_ATTEMPTS = 10_000;

export class ImpossibleConfiguration extends Error {
  constructor(
    message: string,
    readonly path = '',
  ) {
    super(message);
    this.name = 'ImpossibleConfiguration';
  }
}

/**
 * Zieht so lange, bis `build` ein Ergebnis liefert. Nach {@link MAX_ATTEMPTS}
 * Versuchen gilt die Konfiguration als widersprüchlich (Akzeptanz 3.1).
 */
export function attempt<T>(
  build: () => T | null,
  description: string,
  maxAttempts = MAX_ATTEMPTS,
): T {
  for (let index = 0; index < maxAttempts; index += 1) {
    const result = build();
    if (result !== null) return result;
  }
  throw new ImpossibleConfiguration(
    `${description}: auch nach ${maxAttempts} Versuchen keine passende Aufgabe gefunden.`,
  );
}

// ---------------------------------------------------------------------------
// Ziffernmuster
// ---------------------------------------------------------------------------

/**
 * Prüft eine Zahl gegen ein Ziffernmuster: `x` steht für eine beliebige Ziffer,
 * `0` für die Null, jede andere Ziffer für sich selbst. Die Länge des Musters
 * legt die Stellenzahl fest (`x0` = zweistellige Zehnerzahl).
 */
export function matchesPattern(value: number, pattern: DigitPattern): boolean {
  if (!Number.isInteger(value) || value < 0) return false;
  const digits = String(value);
  if (digits.length !== pattern.length) return false;
  return [...pattern].every((symbol, index) => symbol === 'x' || symbol === digits[index]);
}

/** Alle Zahlen eines Bereichs, die zum Muster passen. */
export function valuesForPattern(range: NumberRange, pattern?: DigitPattern): number[] {
  const values: number[] = [];
  for (let value = range.min; value <= range.max; value += 1) {
    if (!pattern || matchesPattern(value, pattern)) values.push(value);
  }
  return values;
}

// ---------------------------------------------------------------------------
// Übergänge
// ---------------------------------------------------------------------------

export type Place = 'tens' | 'hundreds' | 'thousands';

const PLACE_VALUE: Record<Place, number> = { tens: 10, hundreds: 100, thousands: 1000 };

/**
 * Übergang an einer Stelle: Beim Addieren überschreitet die Aufgabe die Stelle,
 * wenn die Ziffernsumme darunter zehn erreicht; beim Subtrahieren, wenn
 * entbündelt werden muss.
 */
export function hasCrossing(a: number, b: number, operation: Operation, place: Place): boolean {
  const unit = PLACE_VALUE[place];
  if (operation === 'add') {
    return (a % unit) + (b % unit) >= unit;
  }
  if (operation === 'sub') {
    return a % unit < b % unit;
  }
  if (operation === 'mul') {
    // Multiplikation: Übergang, wenn das Teilprodukt die Stelle überschreitet.
    return (a % unit) * b >= unit;
  }
  // Division: Übergang, wenn nicht stellenweise geteilt werden kann.
  return b !== 0 && a % unit !== 0 && Math.floor(a / unit) !== Math.floor((a - (a % unit)) / unit);
}

export function crossingAllowed(
  a: number,
  b: number,
  operation: Operation,
  place: Place,
  wanted: Crossing | undefined,
): boolean {
  if (!wanted || wanted === 'any') return true;
  const crossing = hasCrossing(a, b, operation, place);
  return wanted === 'with' ? crossing : !crossing;
}

/** Prüft alle geforderten Übergänge einer Aufgabe. */
export function matchesCrossings(
  a: number,
  b: number,
  operation: Operation,
  crossings: { [K in Place]?: Crossing | undefined } | undefined,
): boolean {
  if (!crossings) return true;
  return (['tens', 'hundreds', 'thousands'] as Place[]).every((place) =>
    crossingAllowed(a, b, operation, place, crossings[place]),
  );
}

// ---------------------------------------------------------------------------
// Rechnen
// ---------------------------------------------------------------------------

export const OPERATION_SIGN: Record<Operation, string> = {
  add: '+',
  sub: '−',
  mul: '·',
  div: ':',
};

export function apply(a: number, b: number, operation: Operation): number | null {
  switch (operation) {
    case 'add':
      return a + b;
    case 'sub':
      return a - b;
    case 'mul':
      return a * b;
    case 'div':
      return b === 0 ? null : a / b;
  }
}

export function inRange(value: number, range: NumberRange): boolean {
  return value >= range.min && value <= range.max;
}

export interface DrawOptions {
  range: NumberRange;
  pattern?: DigitPattern | undefined;
  allowZero?: boolean | undefined;
}

/** Zieht eine Zahl aus dem Zahlenraum, passend zu Muster und „Null erlaubt“. */
export function drawNumber(rng: Rng, options: DrawOptions): number {
  const candidates = valuesForPattern(options.range, options.pattern).filter(
    (value) => options.allowZero !== false || value !== 0,
  );
  if (candidates.length === 0) {
    throw new ImpossibleConfiguration(
      options.pattern
        ? `Im Zahlenraum ${options.range.min}–${options.range.max} passt keine Zahl zum Muster „${options.pattern}“.`
        : `Der Zahlenraum ${options.range.min}–${options.range.max} enthält keine erlaubte Zahl.`,
    );
  }
  return rng.pick(candidates);
}

// ---------------------------------------------------------------------------
// Prüfungen
// ---------------------------------------------------------------------------

export function warn(
  path: string,
  message: string,
  severity: Warning['severity'] = 'warning',
): Warning {
  return { path, message, severity };
}

/** Grundprüfungen, die für alle Aufgabenarten gelten. */
export function checkBaseConfig(config: {
  range: NumberRange;
  patterns?: Record<string, DigitPattern> | undefined;
}): Warning[] {
  const warnings: Warning[] = [];
  if (config.range.min > config.range.max) {
    warnings.push(warn('range', 'Der Zahlenraum ist leer: min ist größer als max.', 'error'));
  }
  if (config.range.min < 0) {
    warnings.push(
      warn('range.min', 'Negative Zahlen sind in der Grundschule nicht vorgesehen.', 'hint'),
    );
  }
  for (const [slot, pattern] of Object.entries(config.patterns ?? {})) {
    if (valuesForPattern(config.range, pattern).length === 0) {
      warnings.push(
        warn(
          `patterns.${slot}`,
          `Zum Muster „${pattern}“ gibt es im Zahlenraum ${config.range.min}–${config.range.max} keine Zahl.`,
          'error',
        ),
      );
    }
  }
  return warnings;
}

/** Anzahl der Aufgaben, die in ein Feld passen (Anhang C: „Anzahl aus Feldgröße“). */
export function fitCount(
  capacity: { height: number; maxTasks?: number },
  rowHeight: number,
): number {
  if (capacity.maxTasks !== undefined) return Math.max(1, capacity.maxTasks);
  return Math.max(1, Math.floor(capacity.height / Math.max(rowHeight, 1)));
}
