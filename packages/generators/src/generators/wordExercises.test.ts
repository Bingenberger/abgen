import { describe, expect, it } from 'vitest';
import type { Cell } from '@abgen/model';
import { createRng } from '../rng.js';
import {
  abcOrderGenerator,
  gapParts,
  gapWordsGenerator,
  type AbcOrderConfig,
  type GapWordsConfig,
} from './wordExercises.js';

const gaps = (patch: Partial<GapWordsConfig>, width = 170, height = 56, seed = 'g') =>
  gapWordsGenerator.generate(
    { range: { min: 0, max: 0 }, taskType: 'fill', ...patch } as GapWordsConfig,
    createRng(seed),
    { width, height },
  );

/** Teile eines Wortes: Lücken in eckigen Klammern. */
const shape = (cells: Cell[], i: number) =>
  cells
    .filter((cell) => cell.slot.startsWith(`w${i}.p`))
    .sort((a, b) => Number(a.slot.split('.p')[1]) - Number(b.slot.split('.p')[1]))
    .map((cell) => (cell.role === 'solution' ? `[${cell.value}]` : String(cell.value)))
    .join('');

describe('Lückenwörter', () => {
  it('bestimmte Buchstaben: „ie“ als Einheit', () => {
    expect(gapParts('Biene', 'letters', 'ie')).toEqual([
      { text: 'B', gap: false },
      { text: 'ie', gap: true },
      { text: 'ne', gap: false },
    ]);
    expect(shape(gaps({ words: ['Biene'], gaps: 'letters', letters: 'ie' }), 0)).toBe('B[ie]ne');
  });

  it('Vokale, Zwielaute als Einheit, Groß/klein bleibt', () => {
    expect(shape(gaps({ words: ['Schule'], gaps: 'vowels' }), 0)).toBe('Sch[u]l[e]');
    expect(shape(gaps({ words: ['Eis'], gaps: 'vowels' }), 0)).toBe('[Ei]s');
    expect(shape(gaps({ words: ['Häuser'], gaps: 'vowels' }), 0)).toBe('H[äu]s[e]r');
  });

  it('zufällig: genau ein Buchstabe, nie der erste', () => {
    for (const seed of ['a', 'b', 'c', 'd']) {
      const text = shape(gaps({ words: ['Tasche'], gaps: 'random' }, 170, 56, seed), 0);
      expect(text).toMatch(/^T[^[]*\[[a-zäöüß]\][^[]*$/u);
    }
  });

  it('Wörter ohne Lücke fallen weg; Warnung in der Prüfung', () => {
    const cells = gaps({ words: ['Hund', 'Biene'], gaps: 'letters', letters: 'ie' });
    expect(shape(cells, 0)).toBe('B[ie]ne');
    expect(cells.some((cell) => cell.slot.startsWith('w1.'))).toBe(false);
    const warnings = gapWordsGenerator.validate({
      range: { min: 0, max: 0 },
      taskType: 'fill',
      words: ['Hund', 'Biene'],
      gaps: 'letters',
      letters: 'ie',
    } as GapWordsConfig);
    expect(warnings[0]?.message).toContain('Hund');
  });

  it('nimmt so viele Wörter, wie passen: 14 mm je Zeile, zwei Spalten ab 120 mm', () => {
    const many = Array.from({ length: 100 }, (_, i) => `Biene${i}`);
    const wide = gaps({ words: many, gaps: 'letters', letters: 'ie' }, 170, 56);
    expect(new Set(wide.map((cell) => cell.slot.split('.')[0])).size).toBe(8);
    const narrow = gaps({ words: many, gaps: 'letters', letters: 'ie' }, 100, 56);
    expect(new Set(narrow.map((cell) => cell.slot.split('.')[0])).size).toBe(4);
  });
});

const abc = (patch: Partial<AbcOrderConfig>, height = 80, seed = 'o') =>
  abcOrderGenerator.generate(
    { range: { min: 0, max: 0 }, taskType: 'order', ...patch } as AbcOrderConfig,
    createRng(seed),
    { width: 170, height },
  );

describe('ABC-Ordnen', () => {
  it('Wörter gemischt, Lösung alphabetisch (Umlaute wie im Wörterbuch)', () => {
    const cells = abc({ words: ['Zebra', 'Apfel', 'Ärger', 'biene'] });
    const given = cells.filter((cell) => /^w\d+$/u.test(cell.slot)).map((cell) => cell.value);
    const order = cells.filter((cell) => /^o\d+$/u.test(cell.slot)).map((cell) => cell.value);
    expect([...given].sort()).toEqual(['Apfel', 'Zebra', 'biene', 'Ärger'].sort());
    expect(given).not.toEqual(order);
    expect(order).toEqual(['Apfel', 'Ärger', 'biene', 'Zebra']);
    expect(cells.find((cell) => cell.slot === 'o0')!.role).toBe('solution');
  });

  it('so viele Wörter, wie Schreiblinien passen', () => {
    const many = Array.from({ length: 40 }, (_, i) => `Wort${String(i).padStart(2, '0')}`);
    // 14 mm Wortzeile, dann 12 mm je Linie in zwei Spalten: (80 − 14) / 12 = 5 Zeilen → 10
    expect(abc({ words: many }).filter((cell) => /^o\d+$/u.test(cell.slot))).toHaveLength(10);
  });
});
