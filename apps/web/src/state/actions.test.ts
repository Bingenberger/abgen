import { beforeEach, describe, expect, it } from 'vitest';
import { createDocument, emptyRichText, richTextToPlain } from '@abgen/model';
import { contentBox } from '@abgen/render';
import { createItemOfType, defaultTaskSize } from './factories.js';
import { useViewStore } from './viewStore.js';
import { useEditorStore, itemsOnPage } from './editorStore.js';
import { useSelectionStore } from './selectionStore.js';
import {
  addAssets,
  addGuide,
  addPage,
  applyRects,
  copySelection,
  deleteSelection,
  duplicateSelection,
  groupSelection,
  insertItem,
  insertShape,
  moveGuide,
  moveLayer,
  moveSelectionBy,
  orderSelection,
  pasteClipboard,
  removeGuide,
  replaceWord,
  setWholeTextMark,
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
    const id = insertShape({ x: 10, y: 10, width: 60, height: 30 });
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
    const first = insertShape({ x: 10, y: 10, width: 20, height: 10 });
    const second = insertShape({ x: 50, y: 10, width: 20, height: 10 });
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
    insertShape({ x: 10, y: 10, width: 20, height: 10 });
    duplicateSelection();
    expect(items()).toHaveLength(2);
    expect(items()[1]!.x).toBe(15);
    expect(items()[1]!.id).not.toBe(items()[0]!.id);
  });

  it('fügt auf einer anderen Seite ein', () => {
    insertShape({ x: 10, y: 10, width: 20, height: 10 });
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
    insertShape({ x: 10, y: 10, width: 20, height: 10 });
    deleteSelection();
    expect(items()).toHaveLength(0);
    useEditorStore.getState().undo();
    expect(items()).toHaveLength(1);
  });
});

describe('Gruppen', () => {
  it('sind flach und werden gemeinsam ausgewählt', () => {
    const first = insertShape({ x: 10, y: 10, width: 20, height: 10 });
    const second = insertShape({ x: 50, y: 10, width: 20, height: 10 });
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
    const id = insertShape({ x: 20, y: 20, width: 30, height: 20 });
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
    const id = insertShape({ x: 20, y: 20, width: 30, height: 20 });
    useSelectionStore.getState().select([id]);
    toggleAnchor(guideId);
    toggleAnchor(guideId);
    expect(items()[0]!.anchors).toBeUndefined();
    moveGuide(guideId, 80);
    expect(items()[0]!.x).toBe(20);
  });

  it('entfernen Verankerungen mit der Linie', () => {
    const guideId = addGuide('vertical', 50);
    const id = insertShape({ x: 20, y: 20, width: 30, height: 20 });
    useSelectionStore.getState().select([id]);
    toggleAnchor(guideId);
    removeGuide(guideId);
    expect(items()[0]!.anchors).toBeUndefined();
  });
});

describe('Ebenen', () => {
  it('verschiebt ein Feld in der Ebenenliste', () => {
    const first = insertShape({ x: 0, y: 0, width: 10, height: 10 });
    const second = insertShape({ x: 20, y: 0, width: 10, height: 10 });
    const third = insertShape({ x: 40, y: 0, width: 10, height: 10 });
    expect(items().map((item) => item.id)).toEqual([first, second, third]);

    moveLayer(first, 2);
    expect(items().map((item) => item.id)).toEqual([second, third, first]);

    useSelectionStore.getState().select([second]);
    orderSelection('front');
    expect(items().map((item) => item.id)).toEqual([third, first, second]);
  });
});

describe('Wort ersetzen', () => {
  it('ersetzt auch in einem Feld auf einer anderen Seite', () => {
    const text = createItemOfType('text', { x: 10, y: 10, width: 60, height: 20 });
    if (text.type !== 'text') throw new Error('Textfeld erwartet');
    const base = createDocument({ seed: 1, now: new Date(0) });
    const second = {
      ...base.pages[0]!,
      id: 'p-2',
      items: [{ ...text, content: emptyRichText('Ein Fehlr') }],
    };
    useEditorStore.getState().load({ ...base, pages: [base.pages[0]!, second] });
    useSelectionStore.getState().setPage(0);
    replaceWord(text.id, 'Fehlr', 'Fehler');
    const item = doc().pages[1]!.items[0]!;
    expect(item.type === 'text' && richTextToPlain(item.content)).toBe('Ein Fehler');
  });
});

describe('Seiten und Rückgängig', () => {
  it('bleibt auf einer vorhandenen Seite, wenn Rückgängig eine Seite entfernt', () => {
    addPage();
    expect(useSelectionStore.getState().pageIndex).toBe(1);
    useEditorStore.getState().undo();
    expect(doc().pages).toHaveLength(1);
    expect(useSelectionStore.getState().pageIndex).toBe(0);
  });
});

describe('Ganzen Text auszeichnen', () => {
  it('macht den ganzen Text fett und wieder normal, ein Rückgängig-Schritt je Klick', () => {
    const text = createItemOfType('text', { x: 10, y: 10, width: 60, height: 20 });
    if (text.type !== 'text') throw new Error('Textfeld erwartet');
    useEditorStore.getState().apply('Vorbereiten', (draft) => {
      draft.pages[0]!.items.push({ ...text, content: emptyRichText('Haus') });
    });
    setWholeTextMark([text.id], { type: 'bold' }, true);
    const bold = items()[0]!;
    expect(bold.type === 'text' && JSON.stringify(bold.content)).toContain('"bold"');
    setWholeTextMark([text.id], { type: 'bold' }, false);
    const plain = items()[0]!;
    expect(plain.type === 'text' && JSON.stringify(plain.content)).not.toContain('"bold"');
    useEditorStore.getState().undo();
    expect(JSON.stringify(items()[0])).toContain('"bold"');
  });
});

describe('Übungen einfügen', () => {
  it('breite Übungen liegen ganz im Inhaltsbereich, auch nahe am Rand', () => {
    useViewStore.setState({ visibleCenter: () => ({ x: 150, y: 100 }) });
    for (const kind of ['syllablePuzzle', 'baseTenBlocks', 'numberLine', 'money'] as const) {
      const id = insertItem('task', { taskKind: kind });
      const item = items().find((entry) => entry.id === id)!;
      const box = contentBox(doc().setup, 0);
      expect(item.width, kind).toBe(defaultTaskSize(kind).width);
      expect(item.x + item.width, kind).toBeLessThanOrEqual(box.width + 0.01);
      expect(item.x, kind).toBeGreaterThanOrEqual(0);
    }
  });
});

describe('Bilder ohne Feld ablegen', () => {
  it('legt Bilder in einem Schritt im Dokument ab', () => {
    const asset = {
      id: 'as-neu',
      kind: 'image' as const,
      mime: 'image/png',
      hash: 'b'.repeat(64),
      meta: { name: 'Neu', tags: [] },
      license: { spdx: 'CC0-1.0', attributionRequired: false },
    };
    addAssets([asset]);
    expect(doc().assets['as-neu']?.meta.name).toBe('Neu');
    expect(items()).toHaveLength(0);
    useEditorStore.getState().undo();
    expect(doc().assets['as-neu']).toBeUndefined();
  });
});
