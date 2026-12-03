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

function pattern(cells: Cell[], taskType: 'mirror' | 'ornament'): Item {
  return {
    id: 'it-gp',
    x: 0,
    y: 0,
    width: 50,
    height: 30,
    rotation: 0,
    locked: false,
    type: 'task',
    kind: 'gridPattern',
    mode: 'generated',
    config: { range: { min: 0, max: 0 }, taskType },
    generator: { version: 'gridPattern@1.0.0', reseed: 0 },
    display: {},
    resolved: cells,
  } as Item;
}

const mirror = pattern(
  [
    { slot: 'size', value: '10x6', role: 'given' },
    { slot: 'axis', value: 'v5', role: 'given' },
    { slot: 'c2_3', value: 1, role: 'given' },
    { slot: 'c2_4', value: 1, role: 'given' },
    { slot: 'c2_6', value: 1, role: 'solution' },
    { slot: 'c2_5', value: 1, role: 'solution' },
  ],
  'mirror',
);

const render = (item: Item, mode: RenderMode) => {
  const host = document.createElement('div');
  host.innerHTML = renderToStaticMarkup(<FieldContent item={item} context={context(mode)} />);
  return host;
};

describe('Kästchenmuster: Zeichnung', () => {
  it('Karo mit Spiegelachse; im Arbeitsblatt nur die Figur', () => {
    const host = render(mirror, 'print');
    const axis = host.querySelector('.ab-grid-axis')!;
    expect(axis.getAttribute('x1')).toBe('25');
    expect(axis.getAttribute('x2')).toBe('25');
    expect(host.querySelectorAll('.ab-grid-filled')).toHaveLength(2);
    expect(host.querySelectorAll('.ab-grid-line').length).toBe(11 + 7);
  });

  it('Lösungsblatt: Spiegelbild in der Lösungsfarbe', () => {
    const host = render(mirror, 'solution');
    expect(host.querySelectorAll('.ab-grid-filled')).toHaveLength(4);
    expect(host.querySelectorAll('.ab-grid-filled.is-solution')).toHaveLength(2);
  });

  it('Bandornament: Band als Rahmen', () => {
    const host = render(
      pattern(
        [
          { slot: 'size', value: '10x6', role: 'given' },
          { slot: 'band', value: '1:4:3', role: 'given' },
          { slot: 'c1_0', value: 1, role: 'given' },
        ],
        'ornament',
      ),
      'print',
    );
    const band = host.querySelector('.ab-grid-band')!;
    expect(band.getAttribute('y')).toBe('5');
    expect(band.getAttribute('height')).toBe('20');
  });
});
