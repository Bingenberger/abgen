import { describe, expect, it } from 'vitest';
import { createDocument } from './factory.js';
import type { Item, WorksheetDocument } from './index.js';
import { evaluateAnswers, isCorrect, solutionBar, solutionTargets, targetKey } from './targets.js';

const base = { x: 0, y: 0, width: 40, height: 10, rotation: 0, locked: false };

function sheet(items: Item[]): WorksheetDocument {
  const document_ = createDocument({ seed: 1, now: new Date(0) });
  return { ...document_, pages: [{ ...document_.pages[0]!, items }] };
}

const task = (
  id: string,
  cells: { slot: string; value: unknown; role: string; distractors?: unknown[] }[],
) =>
  ({
    ...base,
    id,
    type: 'task',
    kind: 'operations',
    mode: 'generated',
    config: { range: { min: 0, max: 20 }, taskType: 'result', operations: ['add'] },
    generator: { version: 'operations@1.0.0', reseed: 0 },
    display: { cellWidth: 12, cellHeight: 8, placeholder: 'box' },
    resolved: cells,
  }) as unknown as Item;

const answer = (id: string, text: string, distractors: string[] = []) =>
  ({
    ...base,
    id,
    type: 'solutionText',
    answer: text,
    distractors,
    frame: 'underline',
    equalWidthOnPage: false,
  }) as Item;

describe('Lösungsziele (A.7)', () => {
  it('findet gesuchte Zellen und Lösungsfelder', () => {
    const document_ = sheet([
      task('it-1', [
        { slot: 'r0.first', value: 3, role: 'given' },
        { slot: 'r0.result', value: 7, role: 'solution' },
      ]),
      answer('it-2', 'Haus'),
    ]);
    const targets = solutionTargets(document_);
    expect(targets).toHaveLength(2);
    expect(targets[0]).toMatchObject({
      itemId: 'it-1',
      slot: 'r0.result',
      expected: 7,
      input: 'typed',
    });
    expect(targets[1]).toMatchObject({ itemId: 'it-2', expected: 'Haus', pageIndex: 0 });
  });

  it('lässt digital versteckte Felder aus', () => {
    const hidden = { ...answer('it-1', 'Haus'), hidden: { digital: true } } as Item;
    expect(solutionTargets(sheet([hidden]))).toHaveLength(0);
  });

  it('wählt die Eingabeart nach den Ablenkern', () => {
    const document_ = sheet([answer('it-1', 'Haus', ['Maus'])]);
    expect(solutionTargets(document_)[0]!.input).toBe('dragDrop');
  });

  it('bildet eindeutige Schlüssel', () => {
    expect(targetKey({ itemId: 'it-1' })).toBe('it-1');
    expect(targetKey({ itemId: 'it-1', slot: 'r0.result' })).toBe('it-1:r0.result');
  });

  it('prüft Antworten großzügig', () => {
    const target = {
      itemId: 'it-1',
      expected: 'Haus',
      accept: ['das Haus'],
      input: 'typed',
    } as const;
    expect(isCorrect(target, 'haus')).toBe(true);
    expect(isCorrect(target, ' Das Haus ')).toBe(true);
    expect(isCorrect(target, 'Maus')).toBe(false);
    expect(isCorrect(target, '')).toBe(false);
    const numeric = { itemId: 'it-2', expected: 7, input: 'typed' } as const;
    expect(isCorrect(numeric, '7')).toBe(true);
    expect(isCorrect(numeric, '07')).toBe(true);
    expect(isCorrect(numeric, '8')).toBe(false);
  });

  it('baut die Lösungsleiste mit Ablenkern', () => {
    const document_ = sheet([answer('it-1', 'Haus', ['Maus']), answer('it-2', 'Baum', ['Haus'])]);
    expect(solutionBar(document_, 0)).toEqual(['Haus', 'Maus', 'Baum', 'Haus']);
    expect(solutionBar(document_, 0, { unique: true, sorted: true })).toEqual([
      'Baum',
      'Haus',
      'Maus',
    ]);
  });

  it('bewertet Rechtschreibung auf Wunsch genau und Zahlen mit Dezimalkomma', () => {
    expect(
      isCorrect({ itemId: 'x', input: 'typed', expected: 'Hund', caseSensitive: true }, 'hund'),
    ).toBe(false);
    expect(isCorrect({ itemId: 'x', input: 'typed', expected: 3 }, '3,0')).toBe(true);
    expect(isCorrect({ itemId: 'x', input: 'typed', expected: 0 }, '   ')).toBe(false);
  });
  it('akzeptiert wertgleiche Bezahlungen und Uhrzeiten statt nur einer Schreibweise', () => {
    const payment = {
      itemId: 'x',
      input: 'typed' as const,
      expected: '2,50 €',
      format: 'payment' as const,
      denominations: [50, 100, 200],
    };
    expect(isCorrect(payment, '2 € + 50 ct')).toBe(true);
    expect(isCorrect(payment, '1 € + 1 € + 50 ct')).toBe(true);
    expect(isCorrect(payment, '2,50 €')).toBe(false);
    expect(isCorrect(payment, '2 € + 20 ct')).toBe(false);
    expect(
      isCorrect({ itemId: 'x', input: 'typed', expected: '3:15', format: 'time' }, '15:15 Uhr'),
    ).toBe(true);
  });
  it('zählt Kreuzungsbuchstaben alter Rätsel nicht doppelt', () => {
    const document = sheet([
      task('x', [
        { slot: 'c0_0', value: 'A', role: 'solution' },
        { slot: 'c0_0', value: 'A', role: 'solution' },
      ]),
    ]);
    expect(solutionTargets(document)).toHaveLength(1);
  });
  it('akzeptiert alternative vollständige Zahlenmauern und freie Reihenfolge bei Silbenwörtern', () => {
    const wall = task('wall', [
      { slot: 'r0c0', value: 6, role: 'solution' },
      { slot: 'r0c1', value: 1, role: 'given' },
      { slot: 'r0c2', value: 6, role: 'solution' },
      { slot: 'r1c0', value: 7, role: 'solution' },
      { slot: 'r1c1', value: 7, role: 'solution' },
      { slot: 'r2c0', value: 14, role: 'solution' },
    ]);
    if (wall.type !== 'task') throw new Error('Aufgabe erwartet');
    wall.kind = 'numberWall';
    expect(
      Object.values(
        evaluateAnswers(sheet([wall]), {
          'wall:r0c0': '1',
          'wall:r0c2': '1',
          'wall:r1c0': '2',
          'wall:r1c1': '2',
          'wall:r2c0': '4',
        }),
      ).every(Boolean),
    ).toBe(true);
    const syllables = task('words', [
      { slot: 'w0', value: 'Tasche', role: 'solution' },
      { slot: 'w1', value: 'Blume', role: 'solution' },
    ]);
    if (syllables.type !== 'task') throw new Error('Aufgabe erwartet');
    syllables.kind = 'syllablePuzzle';
    expect(
      Object.values(
        evaluateAnswers(sheet([syllables]), { 'words:w0': 'Blume', 'words:w1': 'Tasche' }),
      ).every(Boolean),
    ).toBe(true);
    expect(
      Object.values(
        evaluateAnswers(sheet([syllables]), { 'words:w0': 'Blume', 'words:w1': 'Blume' }),
      ).every(Boolean),
    ).toBe(false);
  });
});
