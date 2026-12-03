import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { createDocument, type Cell, type Item } from '@abgen/model';
import { numberingMap, type RenderContext, type RenderMode } from '../context.js';
import { FieldContent } from './index.js';
import { cardLayout } from './language.js';

const doc = createDocument({ seed: 1, now: new Date(0) });
const context = (mode: RenderMode): RenderContext => ({
  document: doc,
  pageIndex: 0,
  mode,
  numbers: numberingMap(doc),
});

const task = (kind: string, resolved: Cell[], height = 40): Item =>
  ({
    id: `it-${kind}`,
    x: 0,
    y: 0,
    width: 170,
    height,
    rotation: 0,
    locked: false,
    type: 'task',
    kind,
    mode: 'generated',
    config: { range: { min: 0, max: 0 }, taskType: 'read' },
    generator: { version: `${kind}@1.0.0`, reseed: 0 },
    display: {},
    resolved,
  }) as Item;

const render = (item: Item, mode: RenderMode) => {
  const host = document.createElement('div');
  host.innerHTML = renderToStaticMarkup(<FieldContent item={item} context={context(mode)} />);
  return host;
};

describe('Silbenteppich', () => {
  const carpet = task('syllableCarpet', [
    { slot: 'size', value: '3x2', role: 'given' },
    { slot: 'c0_0', value: 'Ma', role: 'given' },
    { slot: 'c0_1', value: 'Me', role: 'given' },
    { slot: 'c0_2', value: 'Mi', role: 'given' },
    { slot: 'c1_0', value: 'La', role: 'given' },
    { slot: 'c1_1', value: 'Le', role: 'given' },
    { slot: 'c1_2', value: 'Li', role: 'given' },
  ]);

  it('Kästchen mit Silben, jede zweite Zeile hinterlegt', () => {
    const host = render(carpet, 'print');
    expect(host.querySelectorAll('.ab-carpet-cell')).toHaveLength(6);
    expect(host.querySelector('[data-slot="c1_2"]')!.textContent).toBe('Li');
    expect(host.querySelectorAll('.ab-carpet-stripe')).toHaveLength(1);
  });
});

describe('Satzpuzzle', () => {
  const puzzle = task(
    'sentencePuzzle',
    [
      { slot: 's0.w0', value: 'liest', role: 'given' },
      { slot: 's0.w1', value: 'Tim', role: 'given' },
      { slot: 's0.w2', value: '.', role: 'given' },
      { slot: 's0.w3', value: 'Buch', role: 'given' },
      { slot: 's0.w4', value: 'ein', role: 'given' },
      { slot: 's0.solution', value: 'Tim liest ein Buch.', role: 'solution' },
    ],
    22,
  );

  it('Arbeitsblatt: Wortkärtchen und leere Schreiblinie', () => {
    const host = render(puzzle, 'print');
    expect(host.querySelectorAll('.ab-puzzle-card')).toHaveLength(5);
    expect(host.querySelectorAll('.ab-puzzle-line')).toHaveLength(1);
    expect(host.querySelector('[data-slot="s0.solution"]')!.textContent).toBe('');
  });

  it('Lösungsblatt: Satz auf der Linie', () => {
    const host = render(puzzle, 'solution');
    expect(host.querySelector('[data-slot="s0.solution"]')!.textContent).toBe(
      'Tim liest ein Buch.',
    );
  });

  it('Kärtchen passen in die Breite: lange Sätze werden kleiner gesetzt', () => {
    const short = cardLayout(['Tim', 'liest', '.'], 160);
    expect(short.font).toBe(4.6);
    const long = cardLayout(
      Array.from({ length: 8 }, () => 'Wortgruppe'),
      160,
    );
    expect(long.font).toBeLessThan(4.6);
    expect(long.x.at(-1)! + long.widths.at(-1)!).toBeLessThanOrEqual(160 + 1e-6);
  });
});
