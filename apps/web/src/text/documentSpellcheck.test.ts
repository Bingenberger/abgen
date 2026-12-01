import { describe, expect, it } from 'vitest';
import { createDocument, emptyRichText, type WorksheetDocument, type Item } from '@abgen/model';
import { createItemOfType } from '../state/factories.js';
import { documentFindings } from './documentSpellcheck.js';

const rect = { x: 10, y: 10, width: 60, height: 20 };
const checker = {
  correct: (word: string) => !['Fehlr', 'fehlr', 'Tipfehler', 'tipfehler'].includes(word),
};

function withId<T extends Item>(item: T, id: string): T {
  return { ...item, id };
}

function text(id: string, content: string): Item {
  const item = createItemOfType('text', rect);
  if (item.type !== 'text') throw new Error('Textfeld erwartet');
  return withId({ ...item, content: emptyRichText(content) }, id);
}

function bubble(id: string, content: string): Item {
  const item = createItemOfType('bubble', rect);
  if (item.type !== 'bubble') throw new Error('Sprechblase erwartet');
  return withId({ ...item, content: emptyRichText(content) }, id);
}

function table(id: string, cells: string[]): Item {
  const item = createItemOfType('table', rect);
  if (item.type !== 'table') throw new Error('Tabelle erwartet');
  const filled = item.cells.map((row, r) =>
    row.map((cell, c) => ({ ...cell, content: emptyRichText(cells[r * row.length + c] ?? '') })),
  );
  return withId({ ...item, cells: filled }, id);
}

function documentWith(pages: Item[][]): WorksheetDocument {
  const doc = createDocument({ now: new Date(0), seed: 1 });
  const template = doc.pages[0]!;
  return {
    ...doc,
    pages: pages.map((items, index) => ({ ...template, id: `p-${index}`, items })),
  };
}

describe('Rechtschreibung im ganzen Blatt', () => {
  const doc = documentWith([
    [text('t1', 'Ein Fehlr hier'), withId(createItemOfType('shape', rect), 's1')],
    [table('tab', ['Tipfehler']), bubble('b1', 'Fehlr und Fehlr')],
  ]);

  it('findet Fehler auf allen Seiten, in Text, Sprechblase und Tabellenzellen', () => {
    expect(documentFindings(doc, checker, new Set())).toEqual([
      { word: 'Fehlr', pageIndex: 0, itemId: 't1', count: 1 },
      { word: 'Tipfehler', pageIndex: 1, itemId: 'tab', count: 1 },
      { word: 'Fehlr', pageIndex: 1, itemId: 'b1', count: 2 },
    ]);
  });

  it('ignoriert persönliche Wörter', () => {
    expect(documentFindings(doc, checker, new Set(['Fehlr', 'Tipfehler']))).toEqual([]);
  });

  it('ein Blatt ohne Text hat keine Funde', () => {
    expect(documentFindings(documentWith([[]]), checker, new Set())).toEqual([]);
  });
});
