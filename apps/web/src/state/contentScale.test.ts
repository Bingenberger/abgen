import { beforeEach, describe, expect, it } from 'vitest';
import { createDocument, type GridItem, type Item, type TableItem } from '@abgen/model';
import { itemsOnPage, useEditorStore } from './editorStore.js';
import { useSelectionStore } from './selectionStore.js';
import { createItemOfType } from './factories.js';
import { scaleContentPatch, setContentScale } from './contentScale.js';

const DEFAULT_FONT = 12;

const make = (type: Parameters<typeof createItemOfType>[0], extra: Record<string, unknown> = {}) =>
  ({ ...createItemOfType(type, { x: 10, y: 20, width: 60, height: 30 }), ...extra }) as Item;

describe('Inhalt beim Ziehen an der Ecke', () => {
  it('Übung: Größe wächst mit dem Faktor, gekappt auf 25–400 %', () => {
    expect(scaleContentPatch(make('task'), 1.5, DEFAULT_FONT)).toEqual({ contentScale: 1.5 });
    expect(scaleContentPatch(make('task', { contentScale: 1.2 }), 1.5, DEFAULT_FONT)).toEqual({
      contentScale: 1.8,
    });
    expect(scaleContentPatch(make('task', { contentScale: 3 }), 2, DEFAULT_FONT)).toEqual({
      contentScale: 4,
    });
    expect(scaleContentPatch(make('wordSearch'), 0.1, DEFAULT_FONT)).toEqual({
      contentScale: 0.25,
    });
  });

  it('Tabelle: Zeilen, Spalten, Innenabstand und Schrift × Faktor', () => {
    const table = make('table') as TableItem;
    const patch = scaleContentPatch(table, 1.5, DEFAULT_FONT) as Partial<TableItem>;
    expect(patch.rows).toEqual(table.rows.map((row) => Math.round(row * 1.5 * 10) / 10));
    expect(patch.cols).toEqual(table.cols.map((col) => Math.round(col * 1.5 * 10) / 10));
    expect(patch.padding).toBeCloseTo(table.padding * 1.5, 1);
    expect(patch.fontSize).toBe(18);
    expect(
      (scaleContentPatch({ ...table, fontSize: 10 }, 2, DEFAULT_FONT) as Partial<TableItem>)
        .fontSize,
    ).toBe(20);
  });

  it('Karofeld: Kästchen und gesetzte Schrift × Faktor', () => {
    const grid = make('grid') as GridItem;
    expect(scaleContentPatch(grid, 1.5, DEFAULT_FONT)).toEqual({ cellWidth: 15, cellHeight: 15 });
    expect(scaleContentPatch({ ...grid, fontSize: 14 }, 0.5, DEFAULT_FONT)).toEqual({
      cellWidth: 5,
      cellHeight: 5,
      fontSize: 7,
    });
  });

  it('Textfeld, Sprechblase, Lineatur, Form: Inhalt bleibt', () => {
    for (const type of ['text', 'bubble', 'linedText', 'shape', 'image'] as const)
      expect(scaleContentPatch(make(type), 1.5, DEFAULT_FONT), type).toEqual({});
  });
});

describe('Größe in den Eigenschaften', () => {
  let id = '';
  const item = () =>
    itemsOnPage(useEditorStore.getState().document, 0).find((entry) => entry.id === id)!;

  beforeEach(() => {
    useEditorStore.getState().load(createDocument({ seed: 1, now: new Date(0) }));
    useSelectionStore.getState().setPage(0);
    const task = make('task');
    id = task.id;
    useEditorStore.getState().apply('Einfügen', (draft) => {
      draft.pages[0]!.items.push(task);
    });
  });

  it('150 % setzt die Größe und vergrößert den Rahmen ab der Ecke oben links', () => {
    setContentScale([item()], 150);
    expect(item()).toMatchObject({ contentScale: 1.5, x: 10, y: 20, width: 90, height: 45 });
    setContentScale([item()], 100);
    expect(item()).toMatchObject({ contentScale: 1, width: 60, height: 30 });
  });

  it('ein Rückgängig-Schritt', () => {
    setContentScale([item()], 200);
    useEditorStore.getState().undo();
    expect(item().contentScale).toBeUndefined();
    expect(item().width).toBe(60);
  });
});
