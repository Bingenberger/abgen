import { beforeEach, describe, expect, it } from 'vitest';
import { createDocument, type WorksheetDocument } from '@abgen/model';
import { useEditorStore } from './editorStore.js';
import { useSelectionStore } from './selectionStore.js';
import { createItemOfType } from './factories.js';
import {
  duplicatePage,
  headerEnabled,
  insertTemplatePages,
  movePage,
  setFrameBlock,
  setHeaderEnabled,
} from './documentActions.js';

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

describe('Seiten duplizieren und verschieben', () => {
  it('dupliziert eine Seite direkt dahinter, mit neuen Kennungen', () => {
    const shape = { ...createItemOfType('shape', rect), id: 's-1', groupId: 'g-x' };
    const other = { ...createItemOfType('shape', rect), id: 's-2', groupId: 'g-x' };
    useEditorStore.getState().apply('Vorbereiten', (draft) => {
      draft.pages[0]!.items.push(shape, other);
      draft.groups['g-x'] = { id: 'g-x', memberIds: ['s-1', 's-2'] };
    });
    const before = useEditorStore.getState().past.length;
    duplicatePage(0);
    const doc = useEditorStore.getState().document;
    expect(doc.pages).toHaveLength(3);
    expect(doc.pages[2]!.id).toBe('p-2');
    const copy = doc.pages[1]!;
    expect(copy.items.map((item) => item.id)).not.toContain('s-1');
    const groupId = copy.items[0]!.groupId!;
    expect(groupId).not.toBe('g-x');
    expect(doc.groups[groupId]!.memberIds).toEqual(copy.items.map((item) => item.id));
    expect(useSelectionStore.getState().pageIndex).toBe(1);
    expect(useEditorStore.getState().past.length).toBe(before + 1);
  });

  it('verschiebt eine Seite und folgt ihr', () => {
    const ids = () => useEditorStore.getState().document.pages.map((page) => page.id);
    const first = ids()[0];
    movePage(0, 1);
    expect(ids()[1]).toBe(first);
    expect(useSelectionStore.getState().pageIndex).toBe(1);
    useEditorStore.getState().undo();
    expect(ids()[0]).toBe(first);
  });
});

describe('Kopfzeile Name/Datum', () => {
  it('schaltet die Kopfzeile auf allen Seiten aus und mit demselben Rahmen wieder an', () => {
    const doc = () => useEditorStore.getState().document;
    const frameId = doc().pages[0]!.frameId;
    expect(frameId).toBeDefined();
    expect(headerEnabled(doc())).toBe(true);
    setHeaderEnabled(false);
    expect(doc().pages.every((page) => !page.frameId)).toBe(true);
    expect(doc().frames[frameId!]).toBeDefined();
    expect(headerEnabled(doc())).toBe(false);
    setHeaderEnabled(true);
    expect(doc().pages.map((page) => page.frameId)).toEqual([frameId, frameId]);
    useEditorStore.getState().undo();
    expect(headerEnabled(doc())).toBe(false);
  });

  it('legt ohne Rahmen einen Standardrahmen an', () => {
    useEditorStore.getState().apply('Ohne Rahmen', (draft) => {
      draft.frames = {};
      for (const page of draft.pages) delete page.frameId;
    });
    setHeaderEnabled(true);
    const doc = useEditorStore.getState().document;
    expect(Object.keys(doc.frames)).toHaveLength(1);
    expect(doc.pages.every((page) => page.frameId)).toBe(true);
  });
});

describe('Selbsteinschätzung im Rahmen', () => {
  it('ändert Art und Stufenzahl eines Bausteins (rückgängig machbar)', () => {
    const doc = () => useEditorStore.getState().document;
    useEditorStore.getState().apply('Rahmen mit Selbsteinschätzung', (draft) => {
      const id = draft.pages[0]!.frameId!;
      draft.frames[id]!.footer = [{ blocks: [{ kind: 'selfAssessment', style: 'smileys' }] }];
    });
    const id = doc().pages[0]!.frameId!;
    setFrameBlock(id, 'footer', 0, 0, { style: 'stars', levels: 4 });
    expect(doc().frames[id]!.footer[0]!.blocks[0]).toEqual({
      kind: 'selfAssessment',
      style: 'stars',
      levels: 4,
    });
    useEditorStore.getState().undo();
    expect(doc().frames[id]!.footer[0]!.blocks[0]).toEqual({
      kind: 'selfAssessment',
      style: 'smileys',
    });
  });
});
