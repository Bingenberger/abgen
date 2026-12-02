import { beforeEach, describe, expect, it } from 'vitest';
import { createDocument, type GridItem } from '@abgen/model';
import { itemsOnPage, useEditorStore } from './editorStore.js';
import { useSelectionStore } from './selectionStore.js';
import { createItemOfType } from './factories.js';
import { gridSetCellLabel, gridSetLabels, gridToggleCell } from './tableActions.js';
import { moveGridCursor } from './gridCursor.js';

let id = '';
const grid = () =>
  itemsOnPage(useEditorStore.getState().document, 0).find((item) => item.id === id) as GridItem;
const cell = (row: number, col: number) =>
  grid().cells.find((entry) => entry.row === row && entry.col === col);

beforeEach(() => {
  useEditorStore.getState().load(createDocument({ seed: 1, now: new Date(0) }));
  useSelectionStore.getState().setPage(0);
  const item = createItemOfType('grid', { x: 10, y: 10, width: 60, height: 30 });
  id = item.id;
  useEditorStore.getState().apply('Einfügen', (draft) => {
    draft.pages[0]!.items.push(item);
  });
});

describe('Zeichen in ein Kästchen', () => {
  it('setzt, ersetzt und löscht ein Zeichen', () => {
    gridSetCellLabel(id, 0, 1, '7');
    expect(cell(0, 1)).toMatchObject({ label: '7', state: 'empty' });
    gridSetCellLabel(id, 0, 1, '+');
    expect(cell(0, 1)!.label).toBe('+');
    gridSetCellLabel(id, 0, 1, null);
    expect(cell(0, 1)).toBeUndefined();
  });

  it('behält Ausmalen beim Beschriften und beim Löschen des Zeichens', () => {
    gridToggleCell(id, 1, 2, 'filled', '#c0392b');
    gridSetCellLabel(id, 1, 2, '5');
    expect(cell(1, 2)).toMatchObject({ state: 'filled', color: '#c0392b', label: '5' });
    gridSetCellLabel(id, 1, 2, null);
    expect(cell(1, 2)).toMatchObject({ state: 'filled', color: '#c0392b' });
    expect(cell(1, 2)!.label).toBeUndefined();
  });

  it('nimmt nur das erste Zeichen', () => {
    gridSetCellLabel(id, 0, 0, '12');
    expect(cell(0, 0)!.label).toBe('1');
  });

  it('ist ein Rückgängig-Schritt je Eingabe', () => {
    gridSetCellLabel(id, 0, 0, '1');
    gridSetCellLabel(id, 0, 1, '2');
    useEditorStore.getState().undo();
    expect(cell(0, 1)).toBeUndefined();
    expect(cell(0, 0)!.label).toBe('1');
  });
});

describe('Zeichen über das Eingabefeld der Eigenschaften', () => {
  it('lässt Ausmalen stehen, beim Schreiben und beim Löschen', () => {
    gridToggleCell(id, 0, 0, 'filled', '#c0392b');
    gridSetCellLabel(id, 0, 0, '5');
    gridSetLabels(id, '57');
    expect(cell(0, 0)).toMatchObject({ state: 'filled', color: '#c0392b', label: '5' });
    expect(cell(0, 1)).toMatchObject({ state: 'empty', label: '7' });
    gridSetLabels(id, '');
    expect(cell(0, 0)).toMatchObject({ state: 'filled', color: '#c0392b' });
    expect(cell(0, 0)!.label).toBeUndefined();
    expect(cell(0, 1)).toBeUndefined();
  });
});

describe('Cursor im Raster', () => {
  const size = { rows: 3, cols: 4 };

  it('rechts, am Zeilenende in die nächste Zeile, am Rasterende bleiben', () => {
    expect(moveGridCursor({ row: 0, col: 1 }, 'right', size)).toEqual({ row: 0, col: 2 });
    expect(moveGridCursor({ row: 0, col: 3 }, 'next', size)).toEqual({ row: 1, col: 0 });
    expect(moveGridCursor({ row: 2, col: 3 }, 'next', size)).toEqual({ row: 2, col: 3 });
    expect(moveGridCursor({ row: 2, col: 3 }, 'right', size)).toEqual({ row: 2, col: 3 });
  });

  it('links und zurück, am Anfang in die vorige Zeile', () => {
    expect(moveGridCursor({ row: 1, col: 0 }, 'back', size)).toEqual({ row: 0, col: 3 });
    expect(moveGridCursor({ row: 0, col: 0 }, 'back', size)).toEqual({ row: 0, col: 0 });
    expect(moveGridCursor({ row: 1, col: 0 }, 'left', size)).toEqual({ row: 1, col: 0 });
  });

  it('hoch, runter und Zeilenanfang der nächsten Zeile', () => {
    expect(moveGridCursor({ row: 0, col: 2 }, 'down', size)).toEqual({ row: 1, col: 2 });
    expect(moveGridCursor({ row: 2, col: 2 }, 'down', size)).toEqual({ row: 2, col: 2 });
    expect(moveGridCursor({ row: 0, col: 2 }, 'up', size)).toEqual({ row: 0, col: 2 });
    expect(moveGridCursor({ row: 0, col: 2 }, 'newline', size)).toEqual({ row: 1, col: 0 });
    expect(moveGridCursor({ row: 2, col: 2 }, 'newline', size)).toEqual({ row: 2, col: 2 });
  });
});
