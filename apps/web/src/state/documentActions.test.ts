import { beforeEach, describe, expect, it } from 'vitest';
import { createDocument, type WorksheetDocument } from '@abgen/model';
import { useEditorStore } from './editorStore.js';
import { useSelectionStore } from './selectionStore.js';
import { createItemOfType } from './factories.js';
import { insertTemplatePages } from './documentActions.js';

const rect = { x: 10, y: 10, width: 40, height: 20 };
const asset = {
  id: 'a-vorlage',
  kind: 'image' as const,
  mime: 'image/png',
  hash: 'b'.repeat(64),
  meta: { name: 'Bild', tags: [] },
  license: { spdx: 'CC0-1.0', author: 'Test', attributionRequired: false },
};

function template(): WorksheetDocument {
  const base = createDocument({ seed: 2, now: new Date(0) });
  const first = { ...createItemOfType('shape', rect), id: 'v-1', groupId: 'g-1' };
  const second = {
    ...createItemOfType('image', rect, { assetId: 'a-vorlage' }),
    id: 'v-2',
    groupId: 'g-1',
  };
  return {
    ...base,
    assets: { 'a-vorlage': asset },
    groups: { 'g-1': { id: 'g-1', memberIds: ['v-1', 'v-2'] } },
    pages: [{ ...base.pages[0]!, id: 'vp-1', items: [first, second], guides: [] }],
  } as WorksheetDocument;
}

beforeEach(() => {
  const base = createDocument({ seed: 1, now: new Date(0) });
  const two = { ...base, pages: [base.pages[0]!, { ...base.pages[0]!, id: 'p-2' }] };
  useEditorStore.getState().load(two);
  useSelectionStore.getState().setPage(0);
});

describe('Vorlage als neue Seiten einfügen', () => {
  it('fügt die Seiten hinter der aktuellen Seite ein, mit neuen Kennungen', () => {
    insertTemplatePages(template(), 0);
    const doc = useEditorStore.getState().document;
    expect(doc.pages).toHaveLength(3);
    expect(doc.pages[2]!.id).toBe('p-2');
    const inserted = doc.pages[1]!;
    expect(inserted.id).not.toBe('vp-1');
    expect(inserted.items.map((item) => item.id)).not.toContain('v-1');
    const ids = doc.pages.flatMap((page) => [page.id, ...page.items.map((item) => item.id)]);
    expect(new Set(ids).size).toBe(ids.length);
    expect(useSelectionStore.getState().pageIndex).toBe(1);
  });

  it('übernimmt Bilder und Gruppen der Vorlage', () => {
    insertTemplatePages(template(), 0);
    const doc = useEditorStore.getState().document;
    expect(doc.assets['a-vorlage']).toBeDefined();
    const items = doc.pages[1]!.items;
    const groupId = items[0]!.groupId!;
    expect(groupId).not.toBe('g-1');
    expect(doc.groups[groupId]!.memberIds).toEqual(items.map((item) => item.id));
  });

  it('ist ein Rückgängig-Schritt', () => {
    insertTemplatePages(template(), 0);
    useEditorStore.getState().undo();
    expect(useEditorStore.getState().document.pages).toHaveLength(2);
  });
});

describe('Vorlage mit Textfluss einfügen', () => {
  it('führt den Textfluss auf die neuen Felder mit', () => {
    const base = createDocument({ seed: 2, now: new Date(0) });
    const a = createItemOfType('text', rect);
    const b = createItemOfType('text', rect);
    if (a.type !== 'text' || b.type !== 'text') throw new Error('Textfelder erwartet');
    const source = { ...a, id: 'fluss-1', flowTo: 'fluss-2' };
    const target = { ...b, id: 'fluss-2' };
    const outside = { ...b, id: 'fluss-3', flowTo: 'gibts-nicht' };
    const withFlow = {
      ...base,
      pages: [{ ...base.pages[0]!, id: 'vp-1', items: [source, target, outside], guides: [] }],
    } as WorksheetDocument;
    insertTemplatePages(withFlow, 0);
    const items = useEditorStore.getState().document.pages[1]!.items;
    const [first, second, third] = items;
    expect(first!.type === 'text' && first!.flowTo).toBe(second!.id);
    expect(third!.type === 'text' && third!.flowTo).toBeUndefined();
  });
});
