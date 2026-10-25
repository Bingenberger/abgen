import { describe, expect, it } from 'vitest';
import { createDocument } from './factory.js';
import type { Item, WorksheetDocument } from './index.js';
import { isCorrect, solutionBar, solutionTargets, targetKey } from './targets.js';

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
});
