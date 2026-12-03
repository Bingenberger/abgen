import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { createDocument, lineatureGeometry, type LinedTextItem } from '@abgen/model';
import { numberingMap, type RenderContext } from '../context.js';
import { LinedTextContent } from './lineature.js';
import { SWING_PATTERNS, swingParts, swingPath } from './swing.js';

const doc = createDocument({ seed: 1, now: new Date(0) });
const context: RenderContext = {
  document: doc,
  pageIndex: 0,
  mode: 'print',
  numbers: numberingMap(doc),
};

function lineature(patch: Partial<LinedTextItem> = {}): LinedTextItem {
  return {
    id: 'it-l',
    x: 0,
    y: 0,
    width: 170,
    height: 48,
    rotation: 0,
    locked: false,
    type: 'linedText',
    grade: 1,
    lineHeightPercent: 100,
    ratio: '1:1:1',
    highlightMainRow: false,
    rowGap: 6,
    ...patch,
  } as LinedTextItem;
}

const numbers = (d: string) => (d.match(/-?\d+(\.\d+)?/gu) ?? []).map(Number);

describe('Schwungmuster', () => {
  const band = { x0: 10, x1: 160, ascender: 2, xHeight: 6, baseline: 10 };

  it.each(SWING_PATTERNS)('%s bleibt im Feld und füllt die Zeile', (pattern) => {
    const d = swingPath(pattern, band);
    expect(d.startsWith('M10 ')).toBe(true);
    const values = numbers(d);
    const xs = values.filter((_, i) => i % 2 === 0);
    const ys = values.filter((_, i) => i % 2 === 1);
    expect(Math.max(...xs)).toBeLessThanOrEqual(160 + 1e-6);
    expect(Math.max(...xs)).toBeGreaterThan(140);
    // Steuerpunkte von Bögen stehen etwas über, damit die Kurve die Linie erreicht.
    expect(Math.min(...ys)).toBeGreaterThanOrEqual(pattern === 'loop' ? 0 : 2);
    expect(Math.max(...ys)).toBeLessThanOrEqual(12);
  });

  it('nur Schleifen reichen ins Oberband', () => {
    const top = (pattern: (typeof SWING_PATTERNS)[number]) =>
      Math.min(...numbers(swingPath(pattern, band)).filter((_, i) => i % 2 === 1));
    expect(top('loop')).toBeLessThan(6);
    expect(top('castle')).toBeGreaterThanOrEqual(6);
    expect(top('zigzag')).toBeGreaterThanOrEqual(6);
    expect(top('garland')).toBeGreaterThanOrEqual(6);
  });

  it('teilt in Vorlage und Rest', () => {
    const { model, rest } = swingParts('wave', band);
    expect(model.startsWith('M10 ')).toBe(true);
    expect(rest.length).toBeGreaterThan(0);
  });
});

describe('Lineatur mit Schwungübung', () => {
  const render = (item: LinedTextItem) => {
    const host = document.createElement('div');
    host.innerHTML = renderToStaticMarkup(<LinedTextContent item={item} context={context} />);
    return host;
  };

  it('Nachspuren: je Zeile Vorlage schwarz, Rest grau gestrichelt', () => {
    const item = lineature({ swing: 'garland' });
    const host = render(item);
    const rows = lineatureGeometry(item).rows.length;
    expect(rows).toBe(3);
    expect(host.querySelectorAll('.ab-swing-model')).toHaveLength(rows);
    expect(host.querySelectorAll('.ab-swing-trace')).toHaveLength(rows);
    expect(host.querySelector('.ab-swing-trace')!.getAttribute('stroke-dasharray')).toBeTruthy();
  });

  it('Fortsetzen: nur die Vorlage', () => {
    const host = render(lineature({ swing: 'zigzag', swingMode: 'continue' }));
    expect(host.querySelectorAll('.ab-swing-model')).toHaveLength(3);
    expect(host.querySelectorAll('.ab-swing-trace')).toHaveLength(0);
  });

  it('ohne Schwungübung keine Muster', () => {
    expect(render(lineature()).querySelectorAll('.ab-swing-model')).toHaveLength(0);
  });
});
