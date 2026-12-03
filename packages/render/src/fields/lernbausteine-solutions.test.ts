import { describe, expect, it } from 'vitest';
import {
  createDocument,
  type Cell,
  type Item,
  type SelfCheckItem,
  type WorksheetDocument,
} from '@abgen/model';
import { linkedAnswers } from './solutions.js';

const doc = createDocument({ seed: 1, now: new Date(0) });

const task = (kind: string, resolved: Cell[]): Item =>
  ({
    id: 'it-task',
    x: 0,
    y: 0,
    width: 100,
    height: 50,
    rotation: 0,
    locked: false,
    type: 'task',
    kind,
    mode: 'generated',
    config: { range: { min: 0, max: 20 }, taskType: 'fill' },
    generator: { version: `${kind}@1.0.0`, reseed: 0 },
    display: {},
    resolved,
  }) as Item;

const check = {
  id: 'it-check',
  x: 0,
  y: 0,
  width: 60,
  height: 30,
  rotation: 0,
  locked: false,
  type: 'selfCheck',
  linkedItemIds: ['it-task'],
  motif: 'rect',
  distractorCount: 0,
  reseed: 0,
} as Item;

const answers = (item: Item) =>
  linkedAnswers(
    check as SelfCheckItem,
    {
      ...doc,
      pages: [{ ...doc.pages[0]!, items: [item, check] }],
    } as WorksheetDocument,
  );

describe('Selbstkontrolle mit Lernbausteinen', () => {
  it('Entdeckerpäckchen: nur Ergebnisse, nicht Regel und Musterbruch', () => {
    const item = task('discoveryPacket', [
      { slot: 'p0.t0.a', value: 3, role: 'given' },
      { slot: 'p0.t0.result', value: 11, role: 'solution' },
      { slot: 'p0.t1.result', value: 12, role: 'solution' },
      { slot: 'p0.break', value: 1, role: 'solution' },
      { slot: 'p0.rule', value: 'Die erste Zahl …', role: 'solution' },
    ]);
    expect(answers(item)).toEqual(['11', '12']);
  });

  it('Kästchenmuster und Lesemalblatt liefern keine Antworten', () => {
    expect(answers(task('gridPattern', [{ slot: 'c1_2', value: 1, role: 'solution' }]))).toEqual(
      [],
    );
    expect(
      answers(task('readColor', [{ slot: 'p0.color', value: 'rot', role: 'solution' }])),
    ).toEqual([]);
  });

  it('Satzpuzzle liefert keine Antworten (ganze Sätze sind nichts zum Abhaken)', () => {
    expect(
      answers(
        task('sentencePuzzle', [{ slot: 's0.solution', value: 'Tim liest.', role: 'solution' }]),
      ),
    ).toEqual([]);
  });

  it('Rechenrahmen „Ablesen“: die Zahlen', () => {
    expect(answers(task('abacus', [{ slot: 't0.value', value: 13, role: 'solution' }]))).toEqual([
      '13',
    ]);
  });
});
