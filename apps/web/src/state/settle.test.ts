import { describe, expect, it } from 'vitest';
import {
  createDocument,
  emptyRichText,
  type Item,
  type LinedTextItem,
  type TextItem,
  type WorksheetDocument,
} from '@abgen/model';
import { lineatureTargets, snapTextToLineature } from '@abgen/render';
import { baselineOffsetFor } from '../text/baseline.js';
import { settlePendingTexts } from './settle.js';

const lined: LinedTextItem = {
  id: 'l1',
  type: 'linedText',
  x: 10,
  y: 50,
  width: 170,
  height: 48,
  rotation: 0,
  locked: false,
  grade: 1,
  lineHeightPercent: 100,
  ratio: '1:2:1',
  highlightMainRow: false,
};

function text(overrides: Partial<TextItem> = {}): TextItem {
  return {
    id: 'l1-text',
    type: 'text',
    x: 11.5,
    y: 51,
    width: 167,
    height: 48,
    rotation: 0,
    locked: false,
    content: emptyRichText('Mama'),
    effects: [],
    fontSize: 33,
    lineHeightPercent: 103,
    padding: 1,
    autoHeight: true,
    pendingLineatureFit: true,
    ...overrides,
  };
}

function withItems(items: Item[]): WorksheetDocument {
  const document = createDocument({ seed: 1, now: new Date(0) });
  document.pages[0]!.items = items;
  return document;
}

describe('Umgewandelte Textfelder einmessen', () => {
  it('entfernt die Markierung und rastet ein', async () => {
    const before = withItems([lined, text()]);
    const after = await settlePendingTexts(before);
    const settled = after.pages[0]!.items[1] as TextItem;
    expect(settled.pendingLineatureFit).toBeUndefined();
    const fit = snapTextToLineature({
      rect: { x: 11.5, y: 51, width: 167, height: 48 },
      targets: lineatureTargets([lined], ['l1-text']),
      baselineOffset: baselineOffsetFor(text(), before),
    })!;
    expect(settled.y).toBeCloseTo(fit.y, 1);
    expect(settled.fontSize).toBe(fit.fontSizePt);
  });

  it('lässt Dokumente ohne Markierung unverändert', async () => {
    const document = withItems([lined, text({ pendingLineatureFit: undefined })]);
    delete (document.pages[0]!.items[1] as TextItem).pendingLineatureFit;
    expect(await settlePendingTexts(document)).toBe(document);
  });

  it('entfernt die Markierung auch ohne passende Lineatur', async () => {
    const after = await settlePendingTexts(withItems([text({ x: 500 })]));
    expect((after.pages[0]!.items[0] as TextItem).pendingLineatureFit).toBeUndefined();
    expect((after.pages[0]!.items[0] as TextItem).y).toBe(51);
  });
});

describe('Einmessen behält die eigene Schrift (Gutachten C1)', () => {
  it('ändert bei eigener Schriftgröße nur die Lage', async () => {
    const own = text({ fontSize: 20, lineHeightPercent: 169.92 });
    const before = withItems([lined, own]);
    const after = await settlePendingTexts(before);
    const settled = after.pages[0]!.items[1] as TextItem;
    expect(settled.fontSize).toBe(20);
    expect(settled.lineHeightPercent).toBe(169.92);
    // Grundlinie (mit eigener Schrift gemessen) auf der ersten Schreiblinie (50 + 9).
    const offset = baselineOffsetFor(own, before)(20, 169.92);
    expect(Math.abs(settled.y + offset - 59)).toBeLessThanOrEqual(0.051);
  });
});
