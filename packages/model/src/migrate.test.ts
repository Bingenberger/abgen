import { describe, expect, it } from 'vitest';
import { migrate, MigrationError, MIGRATIONS } from './migrate.js';
import { CURRENT_SCHEMA_VERSION } from './document.js';
import { EXAMPLE_DOCUMENT_JSON } from './example.js';
import { checkReferences, documentSchema, parseDocument } from './validate.js';
import { createDocument } from './factory.js';
import { emptyRichText, richTextToPlain } from './text.js';
import type { WorksheetDocument } from './document.js';
import type { LinedTextItem, TextItem } from './items.js';
import {
  estimatedBaselineOffset,
  lineatureFontSizePt,
  legacyLineatureGeometry,
} from './lineature.js';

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
    const geometry = legacyLineatureGeometry({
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

  it('Klasse 3: Textfeld wie vor der neuen Lineatur (alte Geometrie)', () => {
    const text = upgraded([lineature({ grade: 3 })]).pages[0]!.items[1] as TextItem;
    expect({ fontSize: text.fontSize, lineHeightPercent: text.lineHeightPercent }).toEqual({
      fontSize: 22,
      lineHeightPercent: 103.08,
    });
    expect([text.x, text.y, text.width]).toEqual([10.5, 48.7, 169]);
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
    expect(legacyLineatureGeometry(lined).rowHeight).toBeCloseTo(before, 1);
  });

  it('das Ergebnis besteht das Schema 2', () => {
    const result = migrate(v1([lineature({ writingHouse: 'both' })]));
    expect(result.steps[0]).toBe('1→2');
    expect(documentSchema.safeParse(result.document).success).toBe(true);
  });
});

describe('Migration 1→2: Gutachten I1–I3', () => {
  const base = {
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
  };
  function upgrade(item: Record<string, unknown>) {
    const document = structuredClone(createDocument({ seed: 1, now: new Date(0) })) as Record<
      string,
      unknown
    > & { pages: { items: unknown[] }[] };
    document.schemaVersion = 1;
    document.pages[0]!.items = [item];
    return (migrate(document).document as WorksheetDocument).pages[0]!.items;
  }

  it('hält bei ratio "font" mit kleiner Schrift die Zeilenhöhe (I1)', () => {
    const [lined] = upgrade({ ...base, ratio: 'font', fontSize: 16, content: emptyRichText('') });
    const before = ((16 * 25.4) / 72) * 2;
    expect(legacyLineatureGeometry(lined as LinedTextItem).rowHeight).toBeCloseTo(before, 1);
    expect(
      documentSchema.safeParse({
        ...createDocument(),
        pages: [{ ...createDocument().pages[0]!, items: [lined] }],
      }).success,
    ).toBe(true);
  });

  it('übernimmt Tafel-Verhalten und Verankerung (I2)', () => {
    const [, text] = upgrade({
      ...base,
      board: { visibleAtStart: false, toggleOnTap: true },
      anchors: [{ guideId: 'g1' }],
    });
    expect(text).toMatchObject({
      board: { visibleAtStart: false, toggleOnTap: true },
      anchors: [{ guideId: 'g1' }],
    });
  });

  it('dreht den Text mit der Lineatur um deren Mitte (I3)', () => {
    const [lined, text] = upgrade({ ...base, rotation: 180 }) as TextItem[];
    const center = (item: { x: number; y: number; width: number; height: number }) => ({
      x: item.x + item.width / 2,
      y: item.y + item.height / 2,
    });
    const [plain, plainText] = upgrade(base) as TextItem[];
    // Unverdreht liegt die Textmitte um (dx, dy) neben der Lineaturmitte; gedreht um 180° gegenüber.
    const dx = center(plainText!).x - center(plain!).x;
    const dy = center(plainText!).y - center(plain!).y;
    expect(center(text!).x - center(lined!).x).toBeCloseTo(-dx, 1);
    expect(center(text!).y - center(lined!).y).toBeCloseTo(-dy, 1);
    expect(text!.rotation).toBe(180);
    // Gedreht wächst das Feld nicht mit (sonst wandert die Drehmitte).
    expect(text!.autoHeight).toBe(false);
  });
});

describe('Migration 2→3: ohne digitales Blatt', () => {
  const base = { x: 10, y: 10, width: 20, height: 10, rotation: 0, locked: false };
  const shape = (id: string, extra: Record<string, unknown> = {}) => ({
    ...base,
    id,
    type: 'shape',
    kind: 'rect',
    stroke: { color: '#000000', weight: 0.3 },
    fill: { kind: 'none' },
    params: {},
    ...extra,
  });

  function v2(
    items: Record<string, unknown>[],
    extra: (doc: Record<string, unknown>) => void = () => undefined,
  ) {
    const document = structuredClone(createDocument({ seed: 1, now: new Date(0) })) as Record<
      string,
      unknown
    > & { pages: Record<string, unknown>[] };
    document.schemaVersion = 2;
    document.pages[0]!.items = items;
    extra(document);
    return document;
  }
  const upgraded = (doc: unknown) => migrate(doc).document as WorksheetDocument;

  it('entfernt nie gedruckte Vorlesen- und Link-Felder samt Verweisen', () => {
    const doc = upgraded(
      v2(
        [
          shape('s1', { groupId: 'g1' }),
          {
            ...base,
            id: 'a1',
            type: 'audio',
            speechText: 'Hallo',
            lang: 'de',
            invisible: true,
            groupId: 'g1',
          },
          {
            ...base,
            id: 'k1',
            type: 'link',
            url: 'https://example.org',
            security: 'open',
            hidden: { paper: true },
            groupId: 'g2',
          },
          shape('s2', { groupId: 'g2' }),
          shape('s3', { groupId: 'g3' }),
          {
            ...base,
            id: 'a2',
            type: 'audio',
            speechText: 'Nur ich',
            lang: 'de',
            invisible: true,
            groupId: 'g3',
          },
        ],
        (document) => {
          document.groups = {
            g1: { id: 'g1', memberIds: ['s1', 'a1'] },
            g2: { id: 'g2', memberIds: ['k1', 's2'] },
            g3: { id: 'g3', memberIds: ['a2', 's3'] },
          };
        },
      ),
    );
    expect(doc.pages[0]!.items.map((item) => item.id)).toEqual(['s1', 's2', 's3']);
    expect(doc.groups.g1?.memberIds).toEqual(['s1']);
    expect(doc.groups.g2?.memberIds).toEqual(['s2']);
    expect(checkReferences(doc)).toEqual([]);
  });

  it('löscht eine Gruppe, die nur aus entfernten Feldern bestand', () => {
    const doc = upgraded(
      v2(
        [
          {
            ...base,
            id: 'a1',
            type: 'audio',
            speechText: 'x',
            lang: 'de',
            invisible: true,
            groupId: 'g1',
          },
        ],
        (document) => {
          document.groups = { g1: { id: 'g1', memberIds: ['a1'] } };
        },
      ),
    );
    expect(doc.groups).toEqual({});
  });

  it('macht aus output "digital" "paper"', () => {
    const doc = upgraded(
      v2([], (document) => {
        (document.setup as Record<string, unknown>).output = 'digital';
      }),
    );
    expect(doc.setup.output).toBe('paper');
  });

  it('entfernt hidden.digital und page.digital, behält hidden.paper und board', () => {
    const doc = upgraded(
      v2([shape('s1', { hidden: { paper: true, digital: true, board: false } })], (document) => {
        (document.pages as Record<string, unknown>[])[0]!.digital = { isCoverPage: true };
      }),
    );
    const item = doc.pages[0]!.items[0]!;
    expect(item.hidden).toEqual({ paper: true, board: false });
    expect(doc.pages[0]).not.toHaveProperty('digital');
  });

  it('das Ergebnis besteht das aktuelle Schema', () => {
    const result = migrate(
      v2([{ ...base, id: 'a1', type: 'audio', speechText: 'x', lang: 'de', invisible: false }]),
    );
    expect(result.steps).toEqual(['2→3', '3→4']);
    expect((result.document as WorksheetDocument).schemaVersion).toBe(CURRENT_SCHEMA_VERSION);
    expect(documentSchema.safeParse(result.document).success).toBe(true);
  });
});

describe('Migration 2→3: Gedrucktes bleibt (Gutachten 1)', () => {
  const base = { x: 10, y: 10, width: 60, height: 10, rotation: 0, locked: false };
  function upgrade(items: Record<string, unknown>[]) {
    const document = structuredClone(createDocument({ seed: 1, now: new Date(0) })) as Record<
      string,
      unknown
    > & { pages: Record<string, unknown>[] };
    document.schemaVersion = 2;
    document.pages[0]!.items = items;
    const doc = migrate(document).document as WorksheetDocument;
    expect(documentSchema.safeParse(doc).success).toBe(true);
    return doc.pages[0]!.items;
  }

  it('macht aus einem Link-Feld ein Textfeld mit unterstrichener Beschriftung', () => {
    const [text] = upgrade([
      {
        ...base,
        id: 'k1',
        type: 'link',
        url: 'https://example.org/video',
        label: 'Erklärvideo',
        security: 'open',
        groupId: undefined,
      },
    ]) as TextItem[];
    expect(text).toMatchObject({ id: 'k1', type: 'text', x: 10, y: 10, width: 60, height: 10 });
    expect(richTextToPlain(text!.content)).toBe('Erklärvideo');
    const marks = (text!.content.content[0] as { content: { marks?: { type: string }[] }[] })
      .content[0]!.marks!;
    expect(marks.map((mark) => mark.type)).toEqual(expect.arrayContaining(['underline', 'color']));
  });

  it('nimmt ohne Beschriftung die Adresse', () => {
    const [text] = upgrade([
      { ...base, id: 'k1', type: 'link', url: 'https://example.org', security: 'open' },
    ]) as TextItem[];
    expect(richTextToPlain(text!.content)).toBe('https://example.org');
  });

  it('macht aus einem sichtbaren Vorlese-Feld ein Textfeld mit ▶ und Vorlesetext', () => {
    const [text] = upgrade([
      { ...base, id: 'a1', type: 'audio', speechText: 'Lies vor.', lang: 'de', invisible: false },
    ]) as TextItem[];
    expect(text!.type).toBe('text');
    expect(richTextToPlain(text!.content)).toBe('▶ Lies vor.');
  });

  it('entfernt nur, was nie gedruckt wurde (unsichtbar, ohne Text, auf Papier ausgeblendet)', () => {
    const items = upgrade([
      { ...base, id: 'a1', type: 'audio', speechText: 'x', lang: 'de', invisible: true },
      { ...base, id: 'a2', type: 'audio', soundAssetId: 'snd', lang: 'de', invisible: false },
      {
        ...base,
        id: 'k1',
        type: 'link',
        url: 'https://example.org',
        security: 'open',
        hidden: { paper: true },
      },
    ]);
    // Ein Vorlese-Feld nur mit Ton druckte „▶“: das bleibt als Text erhalten.
    expect(items.map((item) => item.id)).toEqual(['a2']);
    expect(richTextToPlain((items[0] as TextItem).content)).toBe('▶');
  });
});

describe('Migration 3→4: Lerngruppen statt Niveau', () => {
  const shape = (id: string, extra: Record<string, unknown> = {}) => ({
    id,
    type: 'shape',
    kind: 'rect',
    x: 10,
    y: 10,
    width: 20,
    height: 10,
    rotation: 0,
    locked: false,
    stroke: { color: '#000000', weight: 0.3 },
    fill: { kind: 'none' },
    params: {},
    ...extra,
  });

  function v3(items: Record<string, unknown>[]) {
    const document = structuredClone(createDocument({ seed: 1, now: new Date(0) })) as Record<
      string,
      unknown
    > & { pages: Record<string, unknown>[] };
    document.schemaVersion = 3;
    document.pages[0]!.items = items;
    return document;
  }

  it('macht aus einem Niveau eine Lerngruppe und lässt „ohne“ weg', () => {
    const { document, steps } = migrate(
      v3([
        shape('a', { differentiation: 'standard' }),
        shape('b', { differentiation: 'none' }),
        shape('c'),
      ]),
    );
    expect(steps).toContain('3→4');
    const items = (document as { pages: { items: Record<string, unknown>[] }[] }).pages[0]!.items;
    expect(items[0]!.levels).toEqual(['standard']);
    expect(items[0]).not.toHaveProperty('differentiation');
    expect(items[1]).not.toHaveProperty('levels');
    expect(items[1]).not.toHaveProperty('differentiation');
    expect(items[2]).not.toHaveProperty('levels');
    expect(() => parseDocument(document)).not.toThrow();
  });
});
