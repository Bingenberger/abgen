import { describe, expect, it } from 'vitest';
import { migrate, MigrationError, MIGRATIONS } from './migrate.js';
import { CURRENT_SCHEMA_VERSION } from './document.js';
import { EXAMPLE_DOCUMENT_JSON } from './example.js';
import { checkReferences, documentSchema, parseDocument } from './validate.js';
import { createDocument } from './factory.js';
import { emptyRichText, richTextToPlain } from './text.js';
import type { WorksheetDocument } from './document.js';
import type { LinedTextItem, TextItem } from './items.js';
import { estimatedBaselineOffset, lineatureFontSizePt, lineatureGeometry } from './lineature.js';

describe('migrate', () => {
  it('ist für die aktuelle Version ein No-op', () => {
    const input = structuredClone(EXAMPLE_DOCUMENT_JSON);
    const { document, steps } = migrate(input);
    expect(steps).toEqual([]);
    expect(document).toStrictEqual(input);
    expect(() => parseDocument(document)).not.toThrow();
  });

  it('ergänzt eine fehlende schemaVersion', () => {
    const input = structuredClone(EXAMPLE_DOCUMENT_JSON) as Record<string, unknown>;
    delete input.schemaVersion;
    const { document } = migrate(input);
    expect((document as Record<string, unknown>).schemaVersion).toBe(CURRENT_SCHEMA_VERSION);
  });

  it('lehnt neuere Dokumente mit verständlichem Hinweis ab', () => {
    expect(() => migrate({ schemaVersion: CURRENT_SCHEMA_VERSION + 1 })).toThrow(MigrationError);
    expect(() => migrate({ schemaVersion: 99 })).toThrow(/Bitte die Anwendung aktualisieren/);
  });

  it('lehnt unsinnige Angaben ab', () => {
    expect(() => migrate('kein Dokument')).toThrow(/muss ein Objekt sein/);
    expect(() => migrate({ schemaVersion: 0 })).toThrow(/Ungültige schemaVersion/);
  });

  it('hat für jede Version unterhalb der aktuellen einen Schritt', () => {
    for (let v = 1; v < CURRENT_SCHEMA_VERSION; v += 1) {
      expect(MIGRATIONS[v], `Migration ${v}→${v + 1}`).toBeTypeOf('function');
    }
  });
});

describe('Migration 1→2: Lineatur ohne Text', () => {
  const lineature = (overrides: Record<string, unknown> = {}) => ({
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
    content: emptyRichText('Mama'),
    effects: [],
    ...overrides,
  });

  function v1(items: Record<string, unknown>[]) {
    const document = structuredClone(createDocument({ seed: 1, now: new Date(0) })) as Record<
      string,
      unknown
    > & { pages: { items: unknown[] }[] };
    document.schemaVersion = 1;
    document.pages[0]!.items = items;
    return document;
  }

  const upgraded = (items: Record<string, unknown>[]) =>
    migrate(v1(items)).document as WorksheetDocument;

  it('wandelt eine Lineatur mit Text in Lineatur plus Textfeld', () => {
    const doc = upgraded([lineature({ writingHouse: 'left' })]);
    const items = doc.pages[0]!.items;
    expect(items.map((item) => item.id)).toEqual(['l1', 'l1-text']);
    const lined = items[0] as unknown as Record<string, unknown>;
    for (const key of ['content', 'effects', 'font', 'fontSize', 'padding', 'autoHeight']) {
      expect(lined, key).not.toHaveProperty(key);
    }
    const text = items[1] as TextItem;
    expect(text.type).toBe('text');
    expect(richTextToPlain(text.content)).toBe('Mama');
    expect(text.autoHeight).toBe(true);
    expect(text.pendingLineatureFit).toBe(true);
    const geometry = lineatureGeometry({
      grade: 1,
      ratio: '1:2:1',
      lineHeightPercent: 100,
      height: 48,
    });
    expect(text.fontSize).toBe(lineatureFontSizePt(geometry));
    expect(((text.fontSize! * 25.4) / 72) * (text.lineHeightPercent! / 100)).toBeCloseTo(12, 1);
    expect(text.x).toBeGreaterThan(10);
    const baseline = text.y + estimatedBaselineOffset(text.fontSize!, text.lineHeightPercent!, 1);
    // Lage auf 0,1 mm gerundet.
    expect(Math.abs(baseline - (50 + geometry.rows[0]!.baseline))).toBeLessThanOrEqual(0.051);
  });

  it('lässt leere Lineaturen ohne Textfeld', () => {
    const doc = upgraded([lineature({ content: emptyRichText('') })]);
    expect(doc.pages[0]!.items.map((item) => item.id)).toEqual(['l1']);
  });

  it('lenkt Textfluss auf das neue Textfeld um', () => {
    const source = {
      id: 't0',
      type: 'text',
      x: 10,
      y: 10,
      width: 80,
      height: 20,
      rotation: 0,
      locked: false,
      content: emptyRichText('Anfang'),
      effects: [],
      flowTo: 'l1',
    };
    const doc = upgraded([source, lineature()]);
    const flow = doc.pages[0]!.items.find((item) => item.id === 't0') as TextItem;
    expect(flow.flowTo).toBe('l1-text');
    expect(checkReferences(doc)).toEqual([]);
  });

  it('rechnet ratio "font" in gleiche Zeilenhöhe um', () => {
    const doc = upgraded([
      lineature({
        ratio: 'font',
        fontSize: 20,
        lineHeightPercent: 150,
        content: emptyRichText(''),
      }),
    ]);
    const lined = doc.pages[0]!.items[0] as LinedTextItem;
    expect(lined.ratio).toBe('auto');
    expect(lined.lineHeightPercent).toBeGreaterThanOrEqual(100);
    expect(lined.lineHeightPercent).toBeLessThanOrEqual(300);
    const before = ((20 * 25.4) / 72) * 2 * 1.5;
    expect(lineatureGeometry(lined).rowHeight).toBeCloseTo(before, 1);
  });

  it('das Ergebnis besteht das Schema 2', () => {
    const result = migrate(v1([lineature({ writingHouse: 'both' })]));
    expect(result.steps).toEqual(['1→2']);
    expect(documentSchema.safeParse(result.document).success).toBe(true);
  });
});
