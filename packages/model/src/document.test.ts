import { describe, expect, it } from 'vitest';
import { exampleDocument, EXAMPLE_DOCUMENT_JSON } from './example.js';
import { createDocument } from './factory.js';
import {
  DocumentValidationError,
  parseDocument,
  replaceUnknownFonts,
  safeParseDocument,
} from './validate.js';
import { roundMm } from './common.js';

describe('Beispieldokument (Anhang A.9)', () => {
  it('validiert', () => {
    const doc = exampleDocument();
    expect(doc.meta.title).toBe('Zahlenmauern bis 20');
    expect(doc.pages).toHaveLength(1);
    expect(doc.pages[0]!.items).toHaveLength(2);
  });

  it('bleibt beim Durchlauf durch das Schema inhaltlich gleich', () => {
    const doc = exampleDocument();
    const again = parseDocument(structuredClone(doc));
    expect(again).toStrictEqual(doc);
  });

  it('setzt Vorgabewerte für weggelassene Listen', () => {
    const doc = exampleDocument();
    const task = doc.pages[0]!.items[1]!;
    expect(task.type).toBe('task');
    expect(doc.pages[0]!.guides).toEqual([]);
    expect(doc.groups).toEqual({});
  });

  it('verwirft unbekannte Felder (A.8 Import)', () => {
    const raw = structuredClone(EXAMPLE_DOCUMENT_JSON) as Record<string, unknown>;
    (raw as { unbekannt?: string }).unbekannt = 'weg damit';
    const doc = parseDocument(raw);
    expect(doc).not.toHaveProperty('unbekannt');
  });
});

describe('Neues Dokument', () => {
  it('ist gültig und hat genau eine leere Seite', () => {
    const doc = createDocument({ title: 'Test', authorId: 'u-1', seed: 1, now: new Date(0) });
    expect(() => parseDocument(doc)).not.toThrow();
    expect(doc.pages).toHaveLength(1);
    expect(doc.pages[0]!.items).toEqual([]);
    expect(doc.pages[0]!.frameId).toBe(Object.keys(doc.frames)[0]);
  });
});

describe('Fehlermeldungen', () => {
  it('nennt Pfad und Grund auf Deutsch', () => {
    const raw = structuredClone(EXAMPLE_DOCUMENT_JSON) as Record<string, unknown>;
    (raw.meta as Record<string, unknown>).title = '';
    const result = safeParseDocument(raw);
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.problems).toEqual([
      { path: 'meta.title', message: 'Das Dokument braucht einen Titel' },
    ]);
  });

  it('meldet fehlerhafte Feldkoordinaten mit Pfad', () => {
    const raw = structuredClone(EXAMPLE_DOCUMENT_JSON) as Record<string, unknown>;
    const pages = raw.pages as Record<string, unknown>[];
    const items = pages[0]!.items as Record<string, unknown>[];
    items[0]!.x = 'links';
    const result = safeParseDocument(raw);
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.problems[0]!.path).toBe('pages[0].items[0].x');
    expect(result.problems[0]!.message).toBe('Länge in mm erwartet');
  });

  it('meldet fehlende Referenzen', () => {
    const doc = exampleDocument();
    doc.pages[0]!.frameId = 'fr-weg';
    const result = safeParseDocument(doc);
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.problems).toEqual([
      {
        path: 'pages[0].frameId',
        message: 'Seitenrahmen "fr-weg" ist im Dokument nicht definiert',
      },
    ]);
  });

  it('wirft DocumentValidationError mit allen Problemen', () => {
    try {
      parseDocument({ schemaVersion: 1 });
      expect.unreachable('sollte werfen');
    } catch (error) {
      expect(error).toBeInstanceOf(DocumentValidationError);
      const problems = (error as DocumentValidationError).problems;
      expect(problems.map((p) => p.path)).toContain('meta');
      expect((error as Error).message).toContain('Dokument ist ungültig');
    }
  });
});

describe('Maßeinheiten', () => {
  it('rundet auf 0,1 mm', () => {
    expect(roundMm(12.34)).toBe(12.3);
    expect(roundMm(-0.049)).toBe(-0);
    const raw = structuredClone(EXAMPLE_DOCUMENT_JSON) as Record<string, unknown>;
    const pages = raw.pages as Record<string, unknown>[];
    const items = pages[0]!.items as Record<string, unknown>[];
    items[0]!.x = 12.3456;
    expect(parseDocument(raw).pages[0]!.items[0]!.x).toBe(12.3);
  });
});

describe('Import unbekannter Schriften', () => {
  it('setzt sie auf die Standardschrift (A.8)', () => {
    const raw = structuredClone(EXAMPLE_DOCUMENT_JSON) as Record<string, unknown>;
    (raw.styles as Record<string, unknown>).defaultFont = { family: 'comic-sans' };
    const { value, replaced } = replaceUnknownFonts(raw, 'andika');
    expect(replaced).toEqual(['comic-sans']);
    const doc = parseDocument(value);
    expect(doc.styles.defaultFont.family).toBe('andika');
  });
});

describe('Bildübungen der Wortlisten-Werkstatt', () => {
  it('ein fehlendes Bild in config.pictures macht das Dokument nicht ungültig', () => {
    const doc = createDocument({ seed: 1, now: new Date(0) });
    doc.pages[0]!.items.push({
      id: 'pw',
      x: 10,
      y: 10,
      width: 170,
      height: 80,
      rotation: 0,
      locked: false,
      type: 'task',
      kind: 'pictureWrite',
      mode: 'generated',
      config: {
        range: { min: 0, max: 0 },
        taskType: 'write',
        words: ['Hund'],
        pictures: { Hund: 'gibt-es-nicht' },
      },
      generator: { version: 'pictureWrite@1.0.0', reseed: 0 },
      display: {},
      resolved: [{ slot: 'w0.img', value: 'gibt-es-nicht', role: 'given' }],
    } as never);
    const result = safeParseDocument(JSON.parse(JSON.stringify(doc)));
    expect(result.ok ? [] : result.problems).toEqual([]);
  });
});

describe('Selbsteinschätzung und hinterlegte Zeilen im Rahmen', () => {
  const withFrame = (block: unknown, extra: Record<string, unknown> = {}) => {
    const document = createDocument({ seed: 1, now: new Date(0) });
    const id = document.pages[0]!.frameId!;
    const frame = { ...document.frames[id]!, footer: [{ blocks: [block] }], ...extra };
    return { ...document, frames: { [id]: frame } };
  };

  it('nimmt 2 bis 5 Stufen an, sonst nicht', () => {
    for (const levels of [2, 3, 4, 5]) {
      expect(
        safeParseDocument(withFrame({ kind: 'selfAssessment', style: 'smileys', levels })).ok,
      ).toBe(true);
    }
    for (const levels of [1, 6, 2.5]) {
      expect(
        safeParseDocument(withFrame({ kind: 'selfAssessment', style: 'smileys', levels })).ok,
      ).toBe(false);
    }
  });

  it('kennt das Hinterlegen der Zeilen je Kopf- und Fußzeile', () => {
    const parsed = safeParseDocument(
      withFrame({ kind: 'pageNumber', format: 'n' }, { stripes: { header: false, footer: true } }),
    );
    expect(parsed.ok && Object.values(parsed.document.frames)[0]!.stripes).toEqual({
      header: false,
      footer: true,
    });
  });
});
