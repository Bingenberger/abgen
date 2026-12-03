import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { createDocument, type Cell, type Item } from '@abgen/model';
import { numberingMap, type RenderContext, type RenderMode } from '../context.js';
import { FieldContent } from './index.js';

const doc = createDocument({ seed: 1, now: new Date(0) });
const context = (mode: RenderMode): RenderContext => ({
  document: doc,
  pageIndex: 0,
  mode,
  numbers: numberingMap(doc),
});

const task = (kind: string, resolved: Cell[], width = 170, height = 40): Item =>
  ({
    id: `it-${kind}`,
    x: 0,
    y: 0,
    width,
    height,
    rotation: 0,
    locked: false,
    type: 'task',
    kind,
    mode: 'generated',
    config: { range: { min: 0, max: 0 }, taskType: 'fill' },
    generator: { version: `${kind}@1.0.0`, reseed: 0 },
    display: {},
    resolved,
  }) as Item;

const render = (item: Item, mode: RenderMode) => {
  const host = document.createElement('div');
  host.innerHTML = renderToStaticMarkup(<FieldContent item={item} context={context(mode)} />);
  return host;
};

describe('Lückenwörter', () => {
  const gaps = task('gapWords', [
    { slot: 'w0.p0', value: 'B', role: 'given' },
    { slot: 'w0.p1', value: 'ie', role: 'solution' },
    { slot: 'w0.p2', value: 'ne', role: 'given' },
    { slot: 'w1.p0', value: 'Br', role: 'given' },
    { slot: 'w1.p1', value: 'ie', role: 'solution' },
    { slot: 'w1.p2', value: 'f', role: 'given' },
  ]);

  it('Arbeitsblatt: Wortteile und leere Lücken mit Linie', () => {
    const host = render(gaps, 'print');
    expect(host.querySelectorAll('.ab-gap-word')).toHaveLength(2);
    expect(host.querySelectorAll('.ab-gap')).toHaveLength(2);
    expect(host.querySelector('[data-slot="w0.p0"]')!.textContent).toBe('B');
    expect(host.querySelector('[data-slot="w0.p1"]')!.textContent).toBe('');
  });

  it('Lösungsblatt: Lücke gefüllt', () => {
    expect(render(gaps, 'solution').querySelector('[data-slot="w0.p1"]')!.textContent).toBe('ie');
  });

  it('erste Grundlinie mindestens 6 mm unter dem Rand', () => {
    const y = Number(
      render(gaps, 'print').querySelector('.ab-gap-word text:last-of-type')!.getAttribute('y'),
    );
    expect(y).toBeGreaterThanOrEqual(6);
  });

  it('zwei Spalten ab 120 mm Breite', () => {
    const host = render(gaps, 'print');
    const second = host.querySelectorAll('.ab-gap-word')[1]!;
    expect(second.getAttribute('transform')).toMatch(/^translate\((8[0-9]|9\d)(\.\d+)? 0\)$/u);
    const narrow = render(
      task('gapWords', gaps.type === 'task' ? gaps.resolved : [], 100),
      'print',
    );
    expect(narrow.querySelectorAll('.ab-gap-word')[1]!.getAttribute('transform')).toBe(
      'translate(0 14)',
    );
  });
});

describe('ABC-Ordnen', () => {
  const order = task(
    'abcOrder',
    [
      { slot: 'w0', value: 'Zebra', role: 'given' },
      { slot: 'w1', value: 'Apfel', role: 'given' },
      { slot: 'w2', value: 'Maus', role: 'given' },
      { slot: 'o0', value: 'Apfel', role: 'solution' },
      { slot: 'o1', value: 'Maus', role: 'solution' },
      { slot: 'o2', value: 'Zebra', role: 'solution' },
    ],
    170,
    50,
  );

  it('Arbeitsblatt: Wortkärtchen und nummerierte leere Linien', () => {
    const host = render(order, 'print');
    expect(host.querySelectorAll('.ab-abc-card')).toHaveLength(3);
    expect(host.querySelectorAll('.ab-abc-line')).toHaveLength(3);
    expect(host.querySelector('[data-slot="o0"]')!.textContent).toBe('');
  });

  it('Lösungsblatt: Wörter in ABC-Reihenfolge auf den Linien', () => {
    const host = render(order, 'solution');
    expect(host.querySelector('[data-slot="o0"]')!.textContent).toBe('Apfel');
    expect(host.querySelector('[data-slot="o2"]')!.textContent).toBe('Zebra');
  });
});
