import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { createDocument, type Cell, type Item } from '@abgen/model';
import { numberingMap, type RenderContext, type RenderMode } from '../context.js';
import { FieldContent } from './index.js';
import { abacusBeads } from './abacus.js';

const doc = createDocument({ seed: 1, now: new Date(0) });
const context = (mode: RenderMode): RenderContext => ({
  document: doc,
  pageIndex: 0,
  mode,
  numbers: numberingMap(doc),
});

function abacus(taskType: 'read' | 'draw', size: 20 | 100, values: number[]): Item {
  const role = taskType === 'draw' ? 'given' : 'solution';
  const resolved: Cell[] = [
    { slot: 'size', value: size, role: 'given' },
    ...values.map((value, i): Cell => ({ slot: `t${i}.value`, value, role })),
  ];
  return {
    id: 'it-ab',
    x: 0,
    y: 0,
    width: 140,
    height: size === 100 ? 60 : 40,
    rotation: 0,
    locked: false,
    type: 'task',
    kind: 'abacus',
    mode: 'generated',
    config: { range: { min: 0, max: size }, taskType, size },
    generator: { version: 'abacus@1.0.0', reseed: 0 },
    display: {},
    resolved,
  } as Item;
}

const render = (item: Item, mode: RenderMode) => {
  const host = document.createElement('div');
  host.innerHTML = renderToStaticMarkup(<FieldContent item={item} context={context(mode)} />);
  return host;
};

describe('Rechenrahmen: Kugeln', () => {
  it('legt Zahlen stangenweise: 37 = drei volle Stangen und 7', () => {
    expect(abacusBeads(37, 100)).toEqual([10, 10, 10, 7, 0, 0, 0, 0, 0, 0]);
    expect(abacusBeads(13, 20)).toEqual([10, 3]);
    expect(abacusBeads(0, 20)).toEqual([0, 0]);
  });
});

describe('Rechenrahmen: Zeichnung', () => {
  it('Zwanzigerrahmen: zwei Stangen, zwanzig Kugeln je Rahmen', () => {
    const host = render(abacus('read', 20, [13, 7]), 'print');
    expect(host.querySelectorAll('.ab-abacus-frame')).toHaveLength(2);
    expect(
      host.querySelectorAll('.ab-abacus-frame')[0]!.querySelectorAll('.ab-abacus-rod'),
    ).toHaveLength(2);
    expect(
      host.querySelectorAll('.ab-abacus-frame')[0]!.querySelectorAll('.ab-abacus-bead'),
    ).toHaveLength(20);
  });

  it('Ablesen: Kugeln geschoben, Zahl nur im Lösungsblatt', () => {
    const sheet = render(abacus('read', 20, [13]), 'print');
    expect(sheet.querySelectorAll('.ab-abacus-bead.is-pushed')).toHaveLength(13);
    expect(sheet.querySelector('[data-slot="t0.value"]')!.textContent).toBe('');
    const solution = render(abacus('read', 20, [13]), 'solution');
    expect(solution.querySelector('[data-slot="t0.value"]')!.textContent).toBe('13');
  });

  it('Einzeichnen: Zahl steht da, keine Kugel geschoben; Lösung malt sie an', () => {
    const sheet = render(abacus('draw', 100, [37]), 'print');
    expect(sheet.querySelector('[data-slot="t0.value"]')!.textContent).toBe('37');
    expect(sheet.querySelectorAll('.ab-abacus-bead')).toHaveLength(100);
    expect(sheet.querySelectorAll('.ab-abacus-bead.is-pushed')).toHaveLength(0);
    const solution = render(abacus('draw', 100, [37]), 'solution');
    expect(solution.querySelectorAll('.ab-abacus-bead.is-pushed')).toHaveLength(37);
  });
});
