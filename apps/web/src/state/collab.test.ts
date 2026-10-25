import { describe, expect, it } from 'vitest';
import * as Y from 'yjs';
import { createDocument, emptyRichText, newId, type Item } from '@abgen/model';
import { readDocument, writeDocument } from './collab.js';

/** Gemeinsames Bearbeiten (Phase 8.4): Abbildung Dokument ↔ Yjs. */

const base = { x: 0, y: 0, width: 50, height: 10, rotation: 0, locked: false };

const text = (id: string, content: string): Item => ({
  ...base,
  id,
  type: 'text',
  content: emptyRichText(content),
  effects: [],
  padding: 1,
});

function sheet(items: Item[]) {
  const document_ = createDocument({ seed: 1, now: new Date(0) });
  return { ...document_, pages: [{ ...document_.pages[0]!, items }] };
}

describe('Dokument im Yjs-Dokument', () => {
  it('schreibt und liest ein Blatt unverändert', () => {
    const document_ = sheet([text('it-1', 'Hallo'), text('it-2', 'Welt')]);
    const doc = new Y.Doc();
    writeDocument(doc, document_, 'local');
    const back = readDocument(doc);
    expect(back).toEqual(document_);
  });

  it('überträgt nur geänderte Felder', () => {
    const doc = new Y.Doc();
    const first = sheet([text('it-1', 'Hallo'), text('it-2', 'Welt')]);
    writeDocument(doc, first, 'local');

    const updates: number[] = [];
    doc.on('update', (update: Uint8Array) => updates.push(update.length));

    const second = {
      ...first,
      pages: [{ ...first.pages[0]!, items: [text('it-1', 'Hallo'), text('it-2', 'Erde')] }],
    };
    writeDocument(doc, second, 'local');
    expect(updates).toHaveLength(1);
    expect(readDocument(doc)!.pages[0]!.items[1]).toEqual(second.pages[0]!.items[1]);
  });

  it('führt Änderungen zweier Lehrkräfte zusammen', () => {
    const start = sheet([text('it-1', 'Eins'), text('it-2', 'Zwei')]);
    const anna = new Y.Doc();
    writeDocument(anna, start, 'local');
    const ben = new Y.Doc();
    Y.applyUpdate(ben, Y.encodeStateAsUpdate(anna));

    // Anna ändert das erste Feld, Ben gleichzeitig das zweite.
    writeDocument(
      anna,
      {
        ...start,
        pages: [{ ...start.pages[0]!, items: [text('it-1', 'Anna'), text('it-2', 'Zwei')] }],
      },
      'local',
    );
    writeDocument(
      ben,
      {
        ...start,
        pages: [{ ...start.pages[0]!, items: [text('it-1', 'Eins'), text('it-2', 'Ben')] }],
      },
      'local',
    );

    // Beide tauschen ihre Änderungen aus.
    const fromAnna = Y.encodeStateAsUpdate(anna, Y.encodeStateVector(ben));
    const fromBen = Y.encodeStateAsUpdate(ben, Y.encodeStateVector(anna));
    Y.applyUpdate(ben, fromAnna);
    Y.applyUpdate(anna, fromBen);

    const merged = readDocument(anna)!;
    expect(JSON.stringify(merged)).toBe(JSON.stringify(readDocument(ben)));
    const [one, two] = merged.pages[0]!.items;
    expect(JSON.stringify(one)).toContain('Anna');
    expect(JSON.stringify(two)).toContain('Ben');
  });

  it('entfernt gelöschte Felder', () => {
    const doc = new Y.Doc();
    const start = sheet([text('it-1', 'Eins'), text('it-2', 'Zwei')]);
    writeDocument(doc, start, 'local');
    writeDocument(
      doc,
      { ...start, pages: [{ ...start.pages[0]!, items: [text('it-1', 'Eins')] }] },
      'local',
    );
    expect(readDocument(doc)!.pages[0]!.items).toHaveLength(1);
    expect(doc.getMap('items').size).toBe(1);
  });

  it('überträgt auch Seiten und Einrichtung', () => {
    const doc = new Y.Doc();
    const start = sheet([text(newId(), 'Hallo')]);
    const changed = {
      ...start,
      meta: { ...start.meta, title: 'Neuer Titel' },
      setup: { ...start.setup, orientation: 'landscape' as const },
    };
    writeDocument(doc, changed, 'local');
    const back = readDocument(doc)!;
    expect(back.meta.title).toBe('Neuer Titel');
    expect(back.setup.orientation).toBe('landscape');
  });
});
