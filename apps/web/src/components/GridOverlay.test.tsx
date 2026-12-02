import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createDocument, type GridItem } from '@abgen/model';
import { itemsOnPage, useEditorStore } from '../state/editorStore.js';
import { useSelectionStore } from '../state/selectionStore.js';
import { createItemOfType } from '../state/factories.js';
import { useGridModeStore } from '../state/gridModeStore.js';
import { GridOverlay } from './GridOverlay.js';
import { GridProperties } from './properties/fields.js';
import { CardQuick } from './editor/cardQuick.js';

let container: HTMLDivElement;
let root: Root;
let id = '';

const grid = () =>
  itemsOnPage(useEditorStore.getState().document, 0).find((item) => item.id === id) as GridItem;
const label = (row: number, col: number) =>
  grid().cells.find((cell) => cell.row === row && cell.col === col)?.label;
const state = (row: number, col: number) =>
  grid().cells.find((cell) => cell.row === row && cell.col === col)?.state ?? 'empty';

/** Overlay neu zeichnen (wie die Leinwand nach jeder Änderung). */
const render = () => act(async () => root.render(<GridOverlay item={grid()} />));
const hit = (row: number, col: number) =>
  container.querySelector<HTMLButtonElement>(`[data-cell="${row}:${col}"]`)!;
const input = () => container.querySelector<HTMLInputElement>('input.grid-input')!;

async function click(row: number, col: number) {
  await act(async () => hit(row, col).click());
  await render();
}

async function key(name: string, init: KeyboardEventInit = {}) {
  const event = new KeyboardEvent('keydown', {
    key: name,
    bubbles: true,
    cancelable: true,
    ...init,
  });
  await act(async () => input().dispatchEvent(event));
  await render();
  return event;
}

async function type(text: string) {
  const field = input();
  const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!;
  await act(async () => {
    setter.call(field, text);
    field.dispatchEvent(new Event('input', { bubbles: true }));
  });
  await render();
}

beforeEach(async () => {
  Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
  useEditorStore.getState().load(createDocument({ seed: 1, now: new Date(0) }));
  useSelectionStore.getState().setPage(0);
  useGridModeStore.setState({ mode: 'write', cursor: null });
  const item = createItemOfType('grid', { x: 10, y: 10, width: 40, height: 30 });
  id = item.id;
  useEditorStore.getState().apply('Einfügen', (draft) => {
    draft.pages[0]!.items.push(item);
  });
  container = document.createElement('div');
  document.body.append(container);
  root = createRoot(container);
  await render();
});

afterEach(async () => {
  await act(async () => root.unmount());
  container.remove();
});

describe('Schreiben ins Karofeld', () => {
  it('Klick setzt den Cursor, malt nicht aus, Eingabefeld hat den Fokus', async () => {
    await click(0, 1);
    expect(state(0, 1)).toBe('empty');
    expect(useGridModeStore.getState().cursor).toEqual({ itemId: id, row: 0, col: 1 });
    expect(container.querySelector('.grid-cursor')).not.toBeNull();
    expect(document.activeElement).toBe(input());
  });

  it('Tippen schreibt Zeichen nach rechts und springt weiter', async () => {
    await click(0, 0);
    await type('12+3');
    expect([label(0, 0), label(0, 1), label(0, 2), label(0, 3)]).toEqual(['1', '2', '+', '3']);
    // 4 Spalten: nach dem letzten Kästchen der Zeile in die nächste Zeile.
    expect(useGridModeStore.getState().cursor).toMatchObject({ row: 1, col: 0 });
    expect(input().value).toBe('');
  });

  it('Pfeile, Rücktaste, Entf, Enter und Esc', async () => {
    await click(0, 0);
    await type('7');
    await key('ArrowDown');
    expect(useGridModeStore.getState().cursor).toMatchObject({ row: 1, col: 1 });
    await type('4');
    expect(label(1, 1)).toBe('4');
    await key('Backspace');
    expect(label(1, 1)).toBeUndefined();
    expect(useGridModeStore.getState().cursor).toMatchObject({ row: 1, col: 1 });
    await key('ArrowUp');
    await key('ArrowLeft');
    await key('Delete');
    expect(label(0, 0)).toBeUndefined();
    await key('Enter');
    expect(useGridModeStore.getState().cursor).toMatchObject({ row: 1, col: 0 });
    await key('Escape');
    expect(useGridModeStore.getState().cursor).toBeNull();
  });

  it('Entf und Pfeile bleiben beim Kästchen (Eingabefeld ist Texteingabe für die Kürzel)', async () => {
    await click(0, 0);
    const event = await key('Delete');
    expect(event.target).toBe(input());
    expect(input().tagName.toLowerCase()).toBe('input');
    expect(grid()).toBeDefined();
  });

  it('Strg+Z macht die letzte Eingabe rückgängig', async () => {
    await click(0, 0);
    await type('5');
    await key('z', { ctrlKey: true });
    expect(label(0, 0)).toBeUndefined();
  });

  it('Ausmalen schaltet wie bisher um', async () => {
    useGridModeStore.getState().setMode('paint');
    await render();
    await click(1, 2);
    expect(state(1, 2)).toBe('filled');
    expect(useGridModeStore.getState().cursor).toBeNull();
  });
});

describe('Befunde der Prüfung', () => {
  it('Abwählen löscht den Cursor; erneutes Auswählen nimmt keinen Fokus', async () => {
    await click(0, 1);
    await act(async () => root.render(<></>));
    expect(useGridModeStore.getState().cursor).toBeNull();
    await render();
    expect(container.querySelector('.grid-cursor')).toBeNull();
    expect(document.activeElement).not.toBe(input());
  });

  it('Cursor außerhalb des Rasters wird ins Raster geholt', async () => {
    useGridModeStore.getState().setCursor({ itemId: id, row: 0, col: 9 });
    await render();
    await type('1');
    expect(label(0, 3)).toBe('1');
    expect(grid().cells.every((cell) => cell.col <= 3 && cell.row <= 2)).toBe(true);
  });

  it('Bildschirmtastatur mit Zusammensetzen (IME): erst am Ende schreiben, nicht doppelt', async () => {
    await click(0, 0);
    const field = input();
    const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!;
    await act(async () => {
      field.dispatchEvent(new CompositionEvent('compositionstart', { bubbles: true }));
      setter.call(field, 'a');
      field.dispatchEvent(new Event('input', { bubbles: true }));
      setter.call(field, 'ä');
      field.dispatchEvent(new Event('input', { bubbles: true }));
    });
    expect(label(0, 0)).toBeUndefined();
    await act(async () => {
      field.dispatchEvent(new CompositionEvent('compositionend', { bubbles: true, data: 'ä' }));
    });
    await render();
    expect(label(0, 0)).toBe('ä');
    expect(label(0, 1)).toBeUndefined();
  });
});

describe('Umschalter und Eigenschaften', () => {
  it('Feld-Karte zeigt Schreiben und Ausmalen', async () => {
    await act(async () => root.render(<CardQuick item={grid()} />));
    const buttons = Array.from(container.querySelectorAll('button'));
    const write = buttons.find((button) => button.textContent?.includes('Schreiben'))!;
    const paint = buttons.find((button) => button.textContent?.includes('Ausmalen'))!;
    expect(write.getAttribute('aria-pressed')).toBe('true');
    await act(async () => paint.click());
    expect(useGridModeStore.getState().mode).toBe('paint');
  });

  it('Eingabefeld „Zeichen“ zeigt nach dem Tippen den neuen Stand', async () => {
    await act(async () => root.render(<GridProperties items={[grid()]} />));
    const area = () => container.querySelector('textarea')!;
    expect(area().value).toBe('');
    await act(async () => {
      useEditorStore.getState().apply('x', (draft) => {
        const item = draft.pages[0]!.items.find((entry) => entry.id === id) as GridItem;
        item.cells.push({ row: 0, col: 1, state: 'empty', label: '9' });
      });
    });
    await act(async () => root.render(<GridProperties items={[grid()]} />));
    expect(area().value).toBe(' 9');
  });
});
