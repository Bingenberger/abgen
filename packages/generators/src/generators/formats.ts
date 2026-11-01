import type { BaseTaskConfig, Cell } from '@abgen/model';
import type { Capacity, TaskGenerator } from '../contract.js';
import type { Rng } from '../rng.js';
import { attempt, checkBaseConfig, drawNumber, fitCount, warn } from '../blocks.js';

/**
 * Neue Formate (Phase 8.2). Sie folgen demselben Vertrag wie die übrigen
 * Aufgabenarten: Zellen mit `slot`, `value` und `role`. Dadurch funktionieren
 * Lösungsblatt, Selbstkontrolle und das digitale Blatt ohne Zusatzarbeit.
 */

// ---------------------------------------------------------------------------
// Stellenwerttafel
// ---------------------------------------------------------------------------

export type PlaceValueTableConfig = BaseTaskConfig & {
  /** Welche Stellen die Tafel zeigt. */
  places?: number;
  /** Anzahl der Zeilen. */
  count?: number;
  /** Zahl gegeben und Stellen gesucht – oder umgekehrt. */
  [key: string]: unknown;
};

export const PLACE_NAMES = ['E', 'Z', 'H', 'T', 'ZT', 'HT'];

/**
 * Stellenwerttafel: Slots `r{i}.number` und `r{i}.p{stelle}` (0 = Einer).
 */
export const placeValueTableGenerator: TaskGenerator<PlaceValueTableConfig> = {
  kind: 'placeValueTable',
  version: '1.0.0',

  generate(config, rng, capacity: Capacity): Cell[] {
    const places = Math.max(2, Math.min(6, config.places ?? 3));
    const count = Math.max(1, Math.min(config.count ?? fitCount(capacity, 10), 12));
    const max = Math.min(config.range.max, 10 ** places - 1);
    const taskType = config.taskType ?? 'split';

    const cells: Cell[] = [{ slot: 'places', value: places, role: 'given' }];
    for (let row = 0; row < count; row += 1) {
      const value = drawNumber(rng, {
        range: { min: Math.max(config.range.min, 10 ** (places - 1)), max },
        allowZero: false,
      });
      cells.push({
        slot: `r${row}.number`,
        value,
        role: taskType === 'join' ? 'solution' : 'given',
      });
      for (let place = 0; place < places; place += 1) {
        const digit = Math.floor(value / 10 ** place) % 10;
        cells.push({
          slot: `r${row}.p${place}`,
          value: digit,
          role: taskType === 'join' ? 'given' : 'solution',
        });
      }
    }
    return cells;
  },

  validate(config) {
    const problems = checkBaseConfig(config);
    if ((config.places ?? 3) > 6) {
      problems.push(warn('places', 'Mehr als sechs Stellen sind in der Grundschule unüblich.'));
    }
    return problems;
  },
};

// ---------------------------------------------------------------------------
// Rechengeld
// ---------------------------------------------------------------------------

/** Münzen und Scheine in Cent (Anhang C: Rechengeld). */
export const MONEY_VALUES = [1, 2, 5, 10, 20, 50, 100, 200, 500, 1000, 2000, 5000];

export type MoneyConfig = BaseTaskConfig & {
  /** Höchstbetrag in Cent. */
  maxCents?: number;
  /** Nur Münzen, nur Scheine oder beides. */
  pieces?: 'coins' | 'notes' | 'both';
  count?: number;
  [key: string]: unknown;
};

/** Betrag in möglichst wenige Münzen und Scheine zerlegen. */
export function splitAmount(cents: number, values = MONEY_VALUES): number[] {
  const out: number[] = [];
  let rest = cents;
  for (const value of [...values].sort((a, b) => b - a)) {
    while (rest >= value) {
      out.push(value);
      rest -= value;
    }
  }
  return out;
}

export function formatCents(cents: number): string {
  const euro = Math.floor(cents / 100);
  const rest = cents % 100;
  return rest === 0 ? `${euro} €` : `${euro},${String(rest).padStart(2, '0')} €`;
}

/**
 * Rechengeld: Slots `r{i}.amount` (Betrag), `r{i}.c{n}` (Münze/Schein) und
 * `r{i}.count`.
 */
export const moneyGenerator: TaskGenerator<MoneyConfig> = {
  kind: 'money',
  version: '1.0.0',

  generate(config, rng, capacity: Capacity): Cell[] {
    const maxCents = config.maxCents ?? Math.max(100, config.range.max * 100);
    const pieces = config.pieces ?? 'both';
    const values = MONEY_VALUES.filter((value) =>
      pieces === 'coins' ? value <= 200 : pieces === 'notes' ? value >= 500 : true,
    );
    const count = Math.max(1, Math.min(config.count ?? fitCount(capacity, 14), 10));
    const taskType = config.taskType ?? 'pay';

    const cells: Cell[] = [];
    for (let row = 0; row < count; row += 1) {
      const unit = pieces === 'notes' ? 500 : 10;
      const amount = attempt(() => {
        const draw = rng.int(1, Math.max(1, Math.floor(maxCents / unit))) * unit;
        return draw <= maxCents && draw > 0 ? draw : null;
      }, 'Mit diesem Betrag lässt sich keine Aufgabe bilden');

      const split = splitAmount(amount, values);
      cells.push({
        slot: `r${row}.amount`,
        value: formatCents(amount),
        role: taskType === 'read' ? 'solution' : 'given',
      });
      split.forEach((value, index) => {
        cells.push({
          slot: `r${row}.c${index}`,
          value,
          role: taskType === 'read' ? 'given' : 'solution',
        });
      });
      cells.push({ slot: `r${row}.count`, value: split.length, role: 'solution' });
    }
    return cells;
  },

  validate(config) {
    const problems = checkBaseConfig(config);
    if ((config.maxCents ?? 1000) < 10) {
      problems.push(warn('maxCents', 'Der Höchstbetrag ist zu klein.'));
    }
    if (config.pieces === 'notes' && (config.maxCents ?? config.range.max * 100) < 500) {
      problems.push(
        warn('maxCents', 'Für Scheine muss der Höchstbetrag mindestens 5 € sein.', 'error'),
      );
    }
    return problems;
  },
};

// ---------------------------------------------------------------------------
// Mehrsystemblöcke
// ---------------------------------------------------------------------------

export type BaseTenConfig = BaseTaskConfig & {
  count?: number;
  /** Blöcke gegeben und Zahl gesucht – oder umgekehrt. */
  [key: string]: unknown;
};

/** Zerlegung einer Zahl in Tausender, Hunderter, Zehner und Einer. */
export function baseTenParts(value: number): {
  thousands: number;
  hundreds: number;
  tens: number;
  ones: number;
} {
  return {
    thousands: Math.floor(value / 1000),
    hundreds: Math.floor((value % 1000) / 100),
    tens: Math.floor((value % 100) / 10),
    ones: value % 10,
  };
}

/**
 * Mehrsystemblöcke: Slots `r{i}.number`, `r{i}.thousands`, `r{i}.hundreds`,
 * `r{i}.tens` und `r{i}.ones`.
 */
export const baseTenBlocksGenerator: TaskGenerator<BaseTenConfig> = {
  kind: 'baseTenBlocks',
  version: '1.0.0',

  generate(config, rng, capacity: Capacity): Cell[] {
    const count = Math.max(1, Math.min(config.count ?? fitCount(capacity, 24), 6));
    const taskType = config.taskType ?? 'count';
    const cells: Cell[] = [];

    for (let row = 0; row < count; row += 1) {
      const value = drawNumber(rng, {
        range: { min: Math.max(1, config.range.min), max: Math.min(config.range.max, 9999) },
        allowZero: false,
      });
      const parts = baseTenParts(value);
      cells.push({
        slot: `r${row}.number`,
        value,
        role: taskType === 'build' ? 'given' : 'solution',
      });
      for (const [name, amount] of Object.entries(parts)) {
        cells.push({
          slot: `r${row}.${name}`,
          value: amount,
          role: taskType === 'build' ? 'solution' : 'given',
        });
      }
    }
    return cells;
  },

  validate(config) {
    const problems = checkBaseConfig(config);
    if (config.range.max > 9999) {
      problems.push(warn('range.max', 'Mehr als 9999 passt nicht ins Blockbild.', 'hint'));
    }
    return problems;
  },
};

// ---------------------------------------------------------------------------
// Richtig/Falsch und Multiple Choice
// ---------------------------------------------------------------------------

export type ChoiceConfig = BaseTaskConfig & {
  /** Vorgegebene Behauptungen bzw. Fragen. */
  statements?: { text: string; correct?: boolean; options?: string[]; answer?: string }[];
  count?: number;
  /** Rechenaufgaben automatisch bilden, wenn nichts vorgegeben ist. */
  auto?: boolean;
  [key: string]: unknown;
};

/**
 * Richtig/Falsch: Slots `r{i}.text` und `r{i}.answer` (Wert `richtig` oder
 * `falsch`).
 */
export const trueFalseGenerator: TaskGenerator<ChoiceConfig> = {
  kind: 'trueFalse',
  version: '1.0.0',

  generate(config, rng, capacity: Capacity): Cell[] {
    const given = config.statements ?? [];
    const count =
      given.length > 0
        ? given.length
        : Math.max(1, Math.min(config.count ?? fitCount(capacity, 10), 12));
    const cells: Cell[] = [];

    for (let row = 0; row < count; row += 1) {
      const entry = given[row];
      if (entry) {
        cells.push({ slot: `r${row}.text`, value: entry.text, role: 'given' });
        cells.push({
          slot: `r${row}.answer`,
          value: entry.correct === false ? 'falsch' : 'richtig',
          role: 'solution',
        });
        continue;
      }
      // Ohne Vorgabe eine Rechenbehauptung würfeln.
      const a = drawNumber(rng, { range: config.range, allowZero: config.allowZero === true });
      const b = drawNumber(rng, { range: config.range, allowZero: config.allowZero === true });
      const correct = rng.chance(0.5);
      const shown = correct ? a + b : a + b + rng.int(1, 3);
      cells.push({ slot: `r${row}.text`, value: `${a} + ${b} = ${shown}`, role: 'given' });
      cells.push({
        slot: `r${row}.answer`,
        value: correct ? 'richtig' : 'falsch',
        role: 'solution',
      });
    }
    return cells;
  },

  validate(config) {
    return checkBaseConfig(config);
  },
};

/**
 * Multiple Choice: Slots `r{i}.text`, `r{i}.o{n}` für die Auswahl und
 * `r{i}.answer` mit der richtigen Antwort.
 */
export const multipleChoiceGenerator: TaskGenerator<ChoiceConfig> = {
  kind: 'multipleChoice',
  version: '1.0.0',

  generate(config, rng, capacity: Capacity): Cell[] {
    const given = config.statements ?? [];
    const count =
      given.length > 0
        ? given.length
        : Math.max(1, Math.min(config.count ?? fitCount(capacity, 14), 10));
    const cells: Cell[] = [];

    for (let row = 0; row < count; row += 1) {
      const entry = given[row];
      if (entry && entry.options && entry.answer) {
        cells.push({ slot: `r${row}.text`, value: entry.text, role: 'given' });
        rng.shuffle(entry.options).forEach((option, index) => {
          cells.push({ slot: `r${row}.o${index}`, value: option, role: 'given' });
        });
        cells.push({ slot: `r${row}.answer`, value: entry.answer, role: 'solution' });
        continue;
      }

      const a = drawNumber(rng, { range: config.range, allowZero: config.allowZero === true });
      const b = drawNumber(rng, { range: config.range, allowZero: config.allowZero === true });
      const result = a + b;
      const options = rng.shuffle([
        String(result),
        String(result + rng.int(1, 3)),
        String(Math.max(0, result - rng.int(1, 3))),
      ]);
      cells.push({ slot: `r${row}.text`, value: `${a} + ${b}`, role: 'given' });
      options.forEach((option, index) => {
        cells.push({ slot: `r${row}.o${index}`, value: option, role: 'given' });
      });
      cells.push({ slot: `r${row}.answer`, value: String(result), role: 'solution' });
    }
    return cells;
  },

  validate(config) {
    const problems = checkBaseConfig(config);
    for (const entry of config.statements ?? []) {
      if (
        !entry.text.trim() ||
        !entry.options ||
        new Set(entry.options).size < 2 ||
        !entry.answer ||
        !entry.options.includes(entry.answer)
      ) {
        problems.push(
          warn(
            'statements',
            'Jede Frage braucht mindestens zwei verschiedene Auswahlantworten und eine richtige Antwort aus dieser Auswahl.',
            'error',
          ),
        );
      }
    }
    return problems;
  },
};

// ---------------------------------------------------------------------------
// Zuordnen per Linie
// ---------------------------------------------------------------------------

export type MatchingConfig = BaseTaskConfig & {
  /** Paare: links und rechts. */
  pairs?: { left: string; right: string }[];
  count?: number;
  [key: string]: unknown;
};

/**
 * Zuordnen per Linie: Slots `l{i}` und `r{i}` sowie `match{i}` mit der
 * richtigen Zuordnung (Index rechts).
 */
export const matchingGenerator: TaskGenerator<MatchingConfig> = {
  kind: 'matching',
  version: '1.0.0',

  generate(config, rng, capacity: Capacity): Cell[] {
    const pairs =
      config.pairs && config.pairs.length > 0
        ? config.pairs
        : Array.from(
            { length: Math.max(2, Math.min(config.count ?? fitCount(capacity, 12), 8)) },
            () => {
              const a = drawNumber(rng, {
                range: config.range,
                allowZero: config.allowZero === true,
              });
              const b = drawNumber(rng, {
                range: config.range,
                allowZero: config.allowZero === true,
              });
              return { left: `${a} + ${b}`, right: String(a + b) };
            },
          );

    const order = rng.shuffle(pairs.map((_, index) => index));
    const cells: Cell[] = [];
    pairs.forEach((pair, index) => {
      cells.push({ slot: `l${index}`, value: pair.left, role: 'given' });
    });
    order.forEach((sourceIndex, position) => {
      cells.push({ slot: `r${position}`, value: pairs[sourceIndex]!.right, role: 'given' });
      cells.push({ slot: `match${sourceIndex}`, value: position, role: 'solution' });
    });
    return cells;
  },

  validate(config) {
    const problems = checkBaseConfig(config);
    if ((config.pairs?.length ?? 2) < 2 && (config.count ?? 4) < 2) {
      problems.push(warn('count', 'Zum Zuordnen braucht es mindestens zwei Paare.'));
    }
    return problems;
  },
};

// ---------------------------------------------------------------------------
// Kreuzworträtsel
// ---------------------------------------------------------------------------

export type CrosswordConfig = BaseTaskConfig & {
  /** Wörter mit Frage. */
  entries?: { word: string; clue: string }[];
  size?: number;
  [key: string]: unknown;
};

export interface CrosswordPlacement {
  word: string;
  clue: string;
  row: number;
  col: number;
  across: boolean;
  number: number;
}

/**
 * Einfaches Kreuzworträtsel: Das erste Wort liegt waagerecht, jedes weitere
 * kreuzt eines der schon gelegten Wörter an einem gleichen Buchstaben.
 */
export function buildCrossword(
  entries: { word: string; clue: string }[],
  size: number,
): { placements: CrosswordPlacement[]; missing: string[] } {
  const grid = new Map<string, string>();
  const placements: CrosswordPlacement[] = [];
  const missing: string[] = [];
  const key = (row: number, col: number) => `${row}:${col}`;

  const fits = (word: string, row: number, col: number, across: boolean): boolean => {
    for (let index = 0; index < word.length; index += 1) {
      const r = across ? row : row + index;
      const c = across ? col + index : col;
      if (r < 0 || c < 0 || r >= size || c >= size) return false;
      const current = grid.get(key(r, c));
      if (current && current !== word[index]) return false;
    }
    return true;
  };

  const place = (
    entry: { word: string; clue: string },
    row: number,
    col: number,
    across: boolean,
  ) => {
    [...entry.word].forEach((char, index) => {
      grid.set(key(across ? row : row + index, across ? col + index : col), char);
    });
    placements.push({
      word: entry.word,
      clue: entry.clue,
      row,
      col,
      across,
      number: placements.length + 1,
    });
  };

  entries.forEach((entry, index) => {
    const word = entry.word.toLocaleUpperCase('de-DE');
    const prepared = { ...entry, word };
    if (index === 0) {
      if (word.length > size) {
        missing.push(word);
        return;
      }
      place(
        prepared,
        Math.floor(size / 2),
        Math.max(0, Math.floor((size - word.length) / 2)),
        true,
      );
      return;
    }

    for (const placed of placements) {
      for (let placedIndex = 0; placedIndex < placed.word.length; placedIndex += 1) {
        const crossIndex = word.indexOf(placed.word[placedIndex]!);
        if (crossIndex < 0) continue;
        const across = !placed.across;
        const row = placed.across ? placed.row - crossIndex : placed.row + placedIndex;
        const col = placed.across ? placed.col + placedIndex : placed.col - crossIndex;
        if (!fits(word, row, col, across)) continue;
        place(prepared, row, col, across);
        return;
      }
    }
    missing.push(word);
  });

  return { placements, missing };
}

/**
 * Kreuzworträtsel: Slots `c{row}_{col}` für die Buchstaben, `n{row}_{col}`
 * für die Nummern und `q{nummer}` für die Fragen.
 */
export const crosswordGenerator: TaskGenerator<CrosswordConfig> = {
  kind: 'crossword',
  version: '1.0.0',

  generate(config, rng): Cell[] {
    const size = Math.max(5, Math.min(20, config.size ?? 11));
    const entries =
      config.entries && config.entries.length > 0
        ? config.entries
        : [
            { word: 'Hund', clue: 'Er bellt.' },
            { word: 'Haus', clue: 'Darin wohnt man.' },
            { word: 'Nase', clue: 'Damit riecht man.' },
          ];
    const { placements, missing } = buildCrossword(rng.shuffle(entries), size);

    const cells: Cell[] = [{ slot: 'size', value: size, role: 'given' }];
    for (const placement of placements) {
      [...placement.word].forEach((char, index) => {
        const row = placement.across ? placement.row : placement.row + index;
        const col = placement.across ? placement.col + index : placement.col;
        cells.push({ slot: `c${row}_${col}`, value: char, role: 'solution' });
      });
      cells.push({
        slot: `n${placement.row}_${placement.col}`,
        value: placement.number,
        role: 'given',
      });
      cells.push({
        slot: `q${placement.number}`,
        value: `${placement.across ? 'waagerecht' : 'senkrecht'}: ${placement.clue}`,
        role: 'given',
      });
    }
    for (const word of missing) {
      cells.push({ slot: `missing.${word}`, value: word, role: 'blank' });
    }
    return [...new Map(cells.map((cell) => [cell.slot, cell])).values()];
  },

  validate(config) {
    const problems = checkBaseConfig(config);
    for (const entry of config.entries ?? []) {
      if (entry.word.length > (config.size ?? 11)) {
        problems.push(warn('entries', `„${entry.word}“ passt nicht in das Gitter.`));
      }
    }
    return problems;
  },
};

// ---------------------------------------------------------------------------
// Silbenrätsel
// ---------------------------------------------------------------------------

export type SyllablePuzzleConfig = BaseTaskConfig & {
  /** Wörter mit Silben in `=`-Schreibweise. */
  words?: string[];
  [key: string]: unknown;
};

/**
 * Silbenrätsel: Die Silben mehrerer Wörter liegen gemischt; die Kinder setzen
 * sie wieder zusammen. Slots `s{i}` für die Silbenkärtchen und `w{i}` für die
 * gesuchten Wörter.
 */
export const syllablePuzzleGenerator: TaskGenerator<SyllablePuzzleConfig> = {
  kind: 'syllablePuzzle',
  version: '1.0.0',

  generate(config, rng): Cell[] {
    const words = config.words?.length ? config.words : ['Ta=sche', 'Blu=me', 'Som=mer'];
    const syllables = words.flatMap((word) => word.split('='));
    const mixed = rng.shuffle(syllables);

    const cells: Cell[] = mixed.map((syllable, index) => ({
      slot: `s${index}`,
      value: syllable,
      role: 'given' as const,
    }));
    words.forEach((word, index) => {
      cells.push({ slot: `w${index}`, value: word.replaceAll('=', ''), role: 'solution' });
    });
    return cells;
  },

  validate(config) {
    const problems = checkBaseConfig(config);
    for (const word of config.words ?? []) {
      if (!word.includes('=')) {
        problems.push(warn('words', `„${word}“ braucht Silben mit „=“.`));
      }
    }
    return problems;
  },
};

// ---------------------------------------------------------------------------
// Anlauttabelle
// ---------------------------------------------------------------------------

export type PhonicsTableConfig = BaseTaskConfig & {
  /** Eigene Anlautwörter: Buchstabe → Wort. */
  words?: Record<string, string>;
  cols?: number;
  [key: string]: unknown;
};

/** Anlautwörter des Grundwortschatzes. */
export const PHONICS_WORDS: Record<string, string> = {
  A: 'Affe',
  B: 'Ball',
  C: 'Computer',
  D: 'Dose',
  E: 'Esel',
  F: 'Fisch',
  G: 'Gabel',
  H: 'Hund',
  I: 'Insel',
  J: 'Jacke',
  K: 'Katze',
  L: 'Lampe',
  M: 'Maus',
  N: 'Nase',
  O: 'Oma',
  P: 'Pilz',
  Q: 'Quelle',
  R: 'Rose',
  S: 'Sonne',
  T: 'Tisch',
  U: 'Uhr',
  V: 'Vogel',
  W: 'Wolke',
  X: 'Xylofon',
  Y: 'Yoga',
  Z: 'Zahn',
  Ä: 'Äpfel',
  Ö: 'Öl',
  Ü: 'Übung',
  Au: 'Auto',
  Ei: 'Eis',
  Eu: 'Eule',
  Sch: 'Schule',
  Ch: 'Buch',
};

/**
 * Anlauttabelle: Slots `c{i}.letter` und `c{i}.word`. Sie ist kein Rätsel,
 * sondern eine Lernhilfe – alle Zellen sind `given`.
 */
export const phonicsTableGenerator: TaskGenerator<PhonicsTableConfig> = {
  kind: 'phonicsTable',
  version: '1.0.0',

  generate(config): Cell[] {
    const words = { ...PHONICS_WORDS, ...(config.words ?? {}) };
    const cols = Math.max(3, Math.min(8, config.cols ?? 6));
    const entries = Object.entries(words);

    const cells: Cell[] = [{ slot: 'cols', value: cols, role: 'given' }];
    entries.forEach(([letter, word], index) => {
      cells.push({ slot: `c${index}.letter`, value: letter, role: 'given' });
      cells.push({ slot: `c${index}.word`, value: word, role: 'given' });
    });
    return cells;
  },

  validate(config) {
    const problems = checkBaseConfig(config);
    for (const [letter, word] of Object.entries(config.words ?? {})) {
      if (!word.toLocaleLowerCase('de-DE').startsWith(letter.toLocaleLowerCase('de-DE'))) {
        problems.push(warn('words', `„${word}“ beginnt nicht mit „${letter}“.`, 'hint'));
      }
    }
    return problems;
  },
};

/** Für Tests: zieht ein zufälliges Wort aus der Anlauttabelle. */
export function randomPhonics(rng: Rng): [string, string] {
  const entries = Object.entries(PHONICS_WORDS);
  return entries[rng.int(0, entries.length - 1)]! as [string, string];
}
