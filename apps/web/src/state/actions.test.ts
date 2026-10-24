import { beforeEach, describe, expect, it } from 'vitest';
import { createDocument } from '@abgen/model';
import { useEditorStore, itemsOnPage } from './editorStore.js';
import { useSelectionStore } from './selectionStore.js';
import {
  addGuide,
  applyRects,
  copySelection,
  deleteSelection,
  duplicateSelection,
  groupSelection,
  insertPlaceholder,
  moveGuide,
  moveLayer,
  moveSelectionBy,
  orderSelection,
  pasteClipboard,
  removeGuide,
  toggleAnchor,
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

describe('Layoutlinien', () => {
  it('werden angelegt, verschoben und gelöscht', () => {
    const guideId = addGuide('vertical', 50.04);
    expect(doc().pages[0]!.guides).toEqual([
      { id: guideId, axis: 'vertical', position: 50, printable: false },
    ]);
    moveGuide(guideId, 62.5);
    expect(doc().pages[0]!.guides[0]!.position).toBe(62.5);
    removeGuide(guideId);
    expect(doc().pages[0]!.guides).toEqual([]);
  });

  it('nehmen verankerte Felder mit', () => {
    const guideId = addGuide('vertical', 50);
    const id = insertPlaceholder({ x: 20, y: 20, width: 30, height: 20 });
    useSelectionStore.getState().select([id]);
    toggleAnchor(guideId);
    expect(items()[0]!.anchors).toEqual([{ guideId }]);

    moveGuide(guideId, 60);
    expect(items()[0]!.x).toBe(30);

    // Waagerechte Linie wirkt auf y.
    const horizontal = addGuide('horizontal', 10);
    toggleAnchor(horizontal);
    moveGuide(horizontal, 25);
    expect(items()[0]!.y).toBe(35);
  });

  it('lösen die Verankerung beim zweiten Mal', () => {
    const guideId = addGuide('vertical', 50);
    const id = insertPlaceholder({ x: 20, y: 20, width: 30, height: 20 });
    useSelectionStore.getState().select([id]);
    toggleAnchor(guideId);
    toggleAnchor(guideId);
    expect(items()[0]!.anchors).toBeUndefined();
    moveGuide(guideId, 80);
    expect(items()[0]!.x).toBe(20);
  });

  it('entfernen Verankerungen mit der Linie', () => {
    const guideId = addGuide('vertical', 50);
    const id = insertPlaceholder({ x: 20, y: 20, width: 30, height: 20 });
    useSelectionStore.getState().select([id]);
    toggleAnchor(guideId);
    removeGuide(guideId);
    expect(items()[0]!.anchors).toBeUndefined();
  });
});

describe('Ebenen', () => {
  it('verschiebt ein Feld in der Ebenenliste', () => {
    const first = insertPlaceholder({ x: 0, y: 0, width: 10, height: 10 });
    const second = insertPlaceholder({ x: 20, y: 0, width: 10, height: 10 });
    const third = insertPlaceholder({ x: 40, y: 0, width: 10, height: 10 });
    expect(items().map((item) => item.id)).toEqual([first, second, third]);

    moveLayer(first, 2);
    expect(items().map((item) => item.id)).toEqual([second, third, first]);

    useSelectionStore.getState().select([second]);
    orderSelection('front');
    expect(items().map((item) => item.id)).toEqual([third, first, second]);
  });
});
