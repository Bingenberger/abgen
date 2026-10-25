import { describe, expect, it } from 'vitest';
import type { Cell } from '@abgen/model';
import { seedFor } from '../rng.js';
import type { Capacity } from '../contract.js';
import {
  baseTenBlocksGenerator,
  baseTenParts,
  buildCrossword,
  crosswordGenerator,
  formatCents,
  matchingGenerator,
  moneyGenerator,
  multipleChoiceGenerator,
  phonicsTableGenerator,
  PHONICS_WORDS,
  placeValueTableGenerator,
  splitAmount,
  syllablePuzzleGenerator,
  trueFalseGenerator,
} from './formats.js';

/** Property-Tests der neuen Formate (Phase 8.2). */
const RUNS = 100;
const capacity: Capacity = { width: 180, height: 120 };
const rng = (run: number) => seedFor({ documentSeed: 4711, itemId: 'it-1', reseed: run });

const value = (cells: Cell[], slot: string) =>
  cells.find((cell) => cell.slot === slot)?.value ?? null;
const numberAt = (cells: Cell[], slot: string) => Number(value(cells, slot));

describe('Stellenwerttafel', () => {
  it('zerlegt die Zahl stellengerecht', () => {
    for (let run = 0; run < RUNS; run += 1) {
      const cells = placeValueTableGenerator.generate(
        { range: { min: 100, max: 999 }, taskType: 'split', places: 3, count: 2 },
        rng(run),
        capacity,
      );
      for (let row = 0; row < 2; row += 1) {
        const number = numberAt(cells, `r${row}.number`);
        expect(numberAt(cells, `r${row}.p0`)).toBe(number % 10);
        expect(numberAt(cells, `r${row}.p1`)).toBe(Math.floor(number / 10) % 10);
        expect(numberAt(cells, `r${row}.p2`)).toBe(Math.floor(number / 100) % 10);
      }
    }
  });

  it('dreht die Aufgabe um', () => {
    const cells = placeValueTableGenerator.generate(
      { range: { min: 100, max: 999 }, taskType: 'join', places: 3, count: 1 },
      rng(1),
      capacity,
    );
    expect(cells.find((cell) => cell.slot === 'r0.number')?.role).toBe('solution');
    expect(cells.find((cell) => cell.slot === 'r0.p0')?.role).toBe('given');
  });
});

describe('Rechengeld', () => {
  it('zerlegt Beträge in möglichst wenige Münzen und Scheine', () => {
    expect(splitAmount(385)).toEqual([200, 100, 50, 20, 10, 5]);
    expect(splitAmount(100)).toEqual([100]);
    expect(formatCents(385)).toBe('3,85 €');
    expect(formatCents(500)).toBe('5 €');
  });

  it('bleibt beim Höchstbetrag', () => {
    for (let run = 0; run < RUNS; run += 1) {
      const cells = moneyGenerator.generate(
        { range: { min: 0, max: 20 }, taskType: 'pay', maxCents: 2000, count: 2 },
        rng(run),
        capacity,
      );
      for (let row = 0; row < 2; row += 1) {
        const pieces = cells
          .filter((cell) => new RegExp(`^r${row}\\.c\\d+$`, 'u').test(cell.slot))
          .map((cell) => Number(cell.value));
        const total = pieces.reduce((sum, piece) => sum + piece, 0);
        expect(total).toBeLessThanOrEqual(2000);
        expect(formatCents(total)).toBe(String(value(cells, `r${row}.amount`)));
        expect(numberAt(cells, `r${row}.count`)).toBe(pieces.length);
      }
    }
  });

  it('kann sich auf Münzen beschränken', () => {
    const cells = moneyGenerator.generate(
      { range: { min: 0, max: 5 }, taskType: 'pay', maxCents: 200, pieces: 'coins', count: 1 },
      rng(2),
      capacity,
    );
    const pieces = cells
      .filter((cell) => /^r0\.c\d+$/u.test(cell.slot))
      .map((cell) => Number(cell.value));
    for (const piece of pieces) expect(piece).toBeLessThanOrEqual(200);
  });
});

describe('Mehrsystemblöcke', () => {
  it('zerlegt in Tausender, Hunderter, Zehner und Einer', () => {
    expect(baseTenParts(1234)).toEqual({ thousands: 1, hundreds: 2, tens: 3, ones: 4 });
    for (let run = 0; run < RUNS; run += 1) {
      const cells = baseTenBlocksGenerator.generate(
        { range: { min: 10, max: 999 }, taskType: 'count', count: 2 },
        rng(run),
        capacity,
      );
      for (let row = 0; row < 2; row += 1) {
        const number = numberAt(cells, `r${row}.number`);
        const parts = baseTenParts(number);
        expect(numberAt(cells, `r${row}.hundreds`)).toBe(parts.hundreds);
        expect(numberAt(cells, `r${row}.tens`)).toBe(parts.tens);
        expect(numberAt(cells, `r${row}.ones`)).toBe(parts.ones);
      }
    }
  });
});

describe('Richtig/Falsch und Multiple Choice', () => {
  it('bildet prüfbare Behauptungen', () => {
    for (let run = 0; run < RUNS; run += 1) {
      const cells = trueFalseGenerator.generate(
        { range: { min: 1, max: 20 }, taskType: 'check', count: 3 },
        rng(run),
        capacity,
      );
      for (let row = 0; row < 3; row += 1) {
        const text = String(value(cells, `r${row}.text`));
        const match = /^(\d+) \+ (\d+) = (\d+)$/u.exec(text);
        expect(match).not.toBeNull();
        const [, a, b, shown] = match!.map(Number);
        const correct = a! + b! === shown!;
        expect(value(cells, `r${row}.answer`)).toBe(correct ? 'richtig' : 'falsch');
      }
    }
  });

  it('nimmt eigene Behauptungen', () => {
    const cells = trueFalseGenerator.generate(
      {
        range: { min: 0, max: 10 },
        taskType: 'check',
        statements: [{ text: 'Die Erde ist rund.', correct: true }],
      },
      rng(3),
      capacity,
    );
    expect(value(cells, 'r0.text')).toBe('Die Erde ist rund.');
    expect(value(cells, 'r0.answer')).toBe('richtig');
  });

  it('bietet drei Antworten mit genau einer richtigen', () => {
    for (let run = 0; run < RUNS; run += 1) {
      const cells = multipleChoiceGenerator.generate(
        { range: { min: 1, max: 20 }, taskType: 'choice', count: 2 },
        rng(run),
        capacity,
      );
      for (let row = 0; row < 2; row += 1) {
        const options = cells
          .filter((cell) => cell.slot.startsWith(`r${row}.o`))
          .map((cell) => String(cell.value));
        expect(options).toHaveLength(3);
        expect(options).toContain(String(value(cells, `r${row}.answer`)));
      }
    }
  });
});

describe('Zuordnen per Linie', () => {
  it('mischt die rechte Spalte und merkt sich die Paare', () => {
    for (let run = 0; run < RUNS; run += 1) {
      const cells = matchingGenerator.generate(
        { range: { min: 1, max: 10 }, taskType: 'match', count: 4 },
        rng(run),
        capacity,
      );
      for (let index = 0; index < 4; index += 1) {
        const left = String(value(cells, `l${index}`));
        const position = numberAt(cells, `match${index}`);
        const right = Number(value(cells, `r${position}`));
        const [a, b] = left.split(' + ').map(Number);
        expect(a! + b!).toBe(right);
      }
    }
  });

  it('nimmt eigene Paare', () => {
    const cells = matchingGenerator.generate(
      {
        range: { min: 0, max: 10 },
        taskType: 'match',
        pairs: [
          { left: 'Hund', right: 'bellt' },
          { left: 'Katze', right: 'miaut' },
        ],
      },
      rng(4),
      capacity,
    );
    expect(value(cells, 'l0')).toBe('Hund');
    const position = numberAt(cells, 'match0');
    expect(value(cells, `r${position}`)).toBe('bellt');
  });
});

describe('Kreuzworträtsel', () => {
  it('legt die Wörter kreuzend ins Gitter', () => {
    const { placements, missing } = buildCrossword(
      [
        { word: 'Hund', clue: 'bellt' },
        { word: 'Nase', clue: 'riecht' },
      ],
      11,
    );
    expect(missing).toEqual([]);
    expect(placements).toHaveLength(2);
    expect(placements[0]!.across).toBe(true);
    expect(placements[1]!.across).toBe(false);
  });

  it('schreibt Buchstaben, Nummern und Fragen in die Zellen', () => {
    const cells = crosswordGenerator.generate(
      {
        range: { min: 0, max: 10 },
        taskType: 'fill',
        size: 11,
        entries: [
          { word: 'Hund', clue: 'bellt' },
          { word: 'Nase', clue: 'riecht' },
        ],
      },
      rng(5),
      capacity,
    );
    const letters = cells.filter((cell) => /^c\d+_\d+$/u.test(cell.slot));
    expect(letters.length).toBeGreaterThanOrEqual(7);
    for (const letter of letters) expect(letter.role).toBe('solution');
    expect(cells.some((cell) => cell.slot === 'q1')).toBe(true);
  });

  it('meldet zu lange Wörter', () => {
    const problems = crosswordGenerator.validate({
      range: { min: 0, max: 10 },
      taskType: 'fill',
      size: 5,
      entries: [{ word: 'Schmetterling', clue: 'bunt' }],
    });
    expect(problems).not.toHaveLength(0);
  });
});

describe('Silbenrätsel', () => {
  it('mischt die Silben und kennt die Wörter', () => {
    const cells = syllablePuzzleGenerator.generate(
      { range: { min: 0, max: 10 }, taskType: 'build', words: ['Ta=sche', 'Blu=me'] },
      rng(6),
      capacity,
    );
    const syllables = cells.filter((cell) => /^s\d+$/u.test(cell.slot)).map((cell) => cell.value);
    expect(syllables.sort()).toEqual(['Blu', 'Ta', 'me', 'sche'].sort());
    expect(value(cells, 'w0')).toBe('Tasche');
    expect(value(cells, 'w1')).toBe('Blume');
  });

  it('mahnt fehlende Silbentrennung an', () => {
    expect(
      syllablePuzzleGenerator.validate({
        range: { min: 0, max: 10 },
        taskType: 'build',
        words: ['Tasche'],
      }),
    ).not.toHaveLength(0);
  });
});

describe('Anlauttabelle', () => {
  it('bringt für jeden Buchstaben ein Wort', () => {
    const cells = phonicsTableGenerator.generate(
      { range: { min: 0, max: 10 }, taskType: 'table', cols: 6 },
      rng(7),
      capacity,
    );
    const letters = cells.filter((cell) => cell.slot.endsWith('.letter'));
    expect(letters.length).toBe(Object.keys(PHONICS_WORDS).length);
    expect(cells.every((cell) => cell.role === 'given')).toBe(true);
  });

  it('nimmt eigene Anlautwörter und prüft sie', () => {
    const cells = phonicsTableGenerator.generate(
      { range: { min: 0, max: 10 }, taskType: 'table', words: { A: 'Ananas' } },
      rng(8),
      capacity,
    );
    expect(cells.some((cell) => cell.value === 'Ananas')).toBe(true);
    expect(
      phonicsTableGenerator.validate({
        range: { min: 0, max: 10 },
        taskType: 'table',
        words: { B: 'Apfel' },
      }),
    ).not.toHaveLength(0);
  });
});
