import { beforeEach, describe, expect, it } from 'vitest';
import { createDocument } from '@abgen/model';
import { useEditorStore, itemsOnPage } from './editorStore.js';
import { useSelectionStore } from './selectionStore.js';
import {
  applyRects,
  copySelection,
  deleteSelection,
  duplicateSelection,
  groupSelection,
  insertPlaceholder,
  moveSelectionBy,
  pasteClipboard,
} from './actions.js';

const doc = () => useEditorStore.getState().document;
const items = () => itemsOnPage(doc(), useSelectionStore.getState().pageIndex);

beforeEach(() => {
  useEditorStore.getState().load(createDocument({ seed: 1, now: new Date(0) }));
  useSelectionStore.getState().setPage(0);
});

describe('Ziehvorgang', () => {
  it('ist nach dem Einrasten ein einziger Undo-Schritt', () => {
    const id = insertPlaceholder({ x: 10, y: 10, width: 60, height: 30 });
    expect(items()).toHaveLength(1);
    const key = 'move-1';
    for (const x of [12, 18, 26, 35]) {
      applyRects([{ id, rect: { x, y: 10, width: 60, height: 30 } }], 'Verschieben', key);
    }
    expect(items()[0]!.x).toBe(35);
    expect(useEditorStore.getState().past).toHaveLength(2);

    useEditorStore.getState().undo();
    expect(items()[0]!.x).toBe(10);

    useEditorStore.getState().undo();
    expect(items()).toHaveLength(0);
  });

  it('verschiebt die ganze Auswahl mit den Pfeiltasten', () => {
    const first = insertPlaceholder({ x: 10, y: 10, width: 20, height: 10 });
    const second = insertPlaceholder({ x: 50, y: 10, width: 20, height: 10 });
    useSelectionStore.getState().select([first, second]);
    moveSelectionBy({ x: 1, y: 5 });
    expect(items().map((item) => [item.x, item.y])).toEqual([
      [11, 15],
      [51, 15],
    ]);
    useEditorStore.getState().undo();
    expect(items().map((item) => item.x)).toEqual([10, 50]);
  });
});

describe('Zwischenablage', () => {
  it('dupliziert mit Versatz', () => {
    insertPlaceholder({ x: 10, y: 10, width: 20, height: 10 });
    duplicateSelection();
    expect(items()).toHaveLength(2);
    expect(items()[1]!.x).toBe(15);
    expect(items()[1]!.id).not.toBe(items()[0]!.id);
  });

  it('fügt auf einer anderen Seite ein', () => {
    insertPlaceholder({ x: 10, y: 10, width: 20, height: 10 });
    copySelection();
    useEditorStore.getState().apply('Seite', (draft) => {
      draft.pages.push({ id: 'p-2', items: [], guides: [] });
    });
    useSelectionStore.getState().setPage(1);
    pasteClipboard();
    expect(itemsOnPage(doc(), 0)).toHaveLength(1);
    expect(itemsOnPage(doc(), 1)).toHaveLength(1);
  });

  it('löscht die Auswahl und stellt sie wieder her', () => {
    insertPlaceholder({ x: 10, y: 10, width: 20, height: 10 });
    deleteSelection();
    expect(items()).toHaveLength(0);
    useEditorStore.getState().undo();
    expect(items()).toHaveLength(1);
  });
});

describe('Gruppen', () => {
  it('sind flach und werden gemeinsam ausgewählt', () => {
    const first = insertPlaceholder({ x: 10, y: 10, width: 20, height: 10 });
    const second = insertPlaceholder({ x: 50, y: 10, width: 20, height: 10 });
    useSelectionStore.getState().select([first, second]);
    groupSelection();
    const groupIds = Object.keys(doc().groups);
    expect(groupIds).toHaveLength(1);
    expect(items().every((item) => item.groupId === groupIds[0])).toBe(true);
  });
});
