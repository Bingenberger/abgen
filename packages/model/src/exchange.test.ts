import { describe, expect, it } from 'vitest';
import {
  EXCHANGE_EXTENSION,
  EXCHANGE_VERSION,
  exchangeFileName,
  importedDocument,
  parseIncomingDocument,
} from './exchange.js';
import { createDocument } from './factory.js';

describe('Austauschformat .ablatt', () => {
  it('benennt die Datei nach dem Titel', () => {
    expect(exchangeFileName('Silben üben')).toBe('Silben-üben.ablatt');
    expect(exchangeFileName('???')).toBe('Arbeitsblatt.ablatt');
    expect(EXCHANGE_EXTENSION).toBe('.ablatt');
    expect(EXCHANGE_VERSION).toBe(1);
  });

  it('prüft ein eingehendes Dokument samt Migration', () => {
    const document = createDocument({ title: 'Herbst' });
    const result = parseIncomingDocument(document);
    expect(result.ok && result.document.meta.title).toBe('Herbst');
  });

  it('nennt die Probleme eines ungültigen Dokuments', () => {
    const result = parseIncomingDocument({ ...createDocument(), pages: 'kaputt' });
    expect(result.ok).toBe(false);
    expect(!result.ok && result.problems.length).toBeGreaterThan(0);
  });

  it('gibt eingelesenen Blättern eine neue ID und den eigenen Namen', () => {
    const document = createDocument({ title: 'Herbst' });
    const copy = importedDocument(document, 'lokal');
    expect(copy.id).not.toBe(document.id);
    expect(copy.meta.authorId).toBe('lokal');
    expect(copy.meta.title).toBe('Herbst');
  });
});

describe('Vorbereitung beim Einlesen', () => {
  const task = {
    id: 't1',
    x: 20,
    y: 40,
    width: 170,
    height: 60,
    rotation: 0,
    locked: false,
    type: 'task',
    kind: 'operations',
    mode: 'generated',
    config: { range: { min: 0, max: 20 }, taskType: 'result', operations: ['add'] },
    generator: { version: 'operations@1.0.0', reseed: 0 },
    resolved: [],
  };
  const body = () => {
    const document = createDocument({ title: 'KI' });
    return { ...document, pages: [{ ...document.pages[0]!, items: [task] }] };
  };

  it('läuft nach der Strukturprüfung und vor der Verweisprüfung', () => {
    const result = parseIncomingDocument(body(), (document) => ({
      ...document,
      pages: document.pages.map((page) => ({
        ...page,
        items: page.items.map((item) =>
          item.type === 'task'
            ? { ...item, resolved: [{ slot: 'r0c0', value: 1, role: 'given' as const }] }
            : item,
        ),
      })),
    }));
    expect(result.ok).toBe(true);
  });

  it('meldet ohne Vorbereitung die leere Aufgabe mit verständlicher Meldung', () => {
    const result = parseIncomingDocument(body());
    expect(result.ok).toBe(false);
    expect(!result.ok && result.problems[0]).toEqual({
      path: 'pages[0].items[0].resolved',
      message: 'Aus den Vorgaben (config) ließ sich keine Aufgabe erzeugen',
    });
  });
});
