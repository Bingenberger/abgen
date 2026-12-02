import {
  emptyRichText,
  type Border,
  type Color,
  type GridCell,
  type Item,
  type TableCell,
} from '@abgen/model';
import { useEditorStore } from './editorStore.js';
import { useSelectionStore } from './selectionStore.js';

const editor = () => useEditorStore.getState();
const selection = () => useSelectionStore.getState();

function withItem<T extends 'table' | 'grid'>(
  id: string,
  type: T,
  label: string,
  recipe: (item: Extract<Item, { type: T }>) => void,
): void {
  const { pageIndex } = selection();
  editor().apply(label, (draft) => {
    const item = draft.pages[pageIndex]?.items.find((candidate) => candidate.id === id);
    if (!item || item.locked || item.type !== type) return;
    recipe(item as Extract<Item, { type: T }>);
  });
}

export function emptyTableCell(border: Border = { kind: 'line', weight: 0.3 }): TableCell {
  return {
    content: emptyRichText(''),
    borders: { top: border, right: border, bottom: border, left: border },
  };
}

// ---------------------------------------------------------------------------
// Tabelle (Phase 2.5)
// ---------------------------------------------------------------------------

export function tableAddRow(id: string, at?: number): void {
  withItem(id, 'table', 'Zeile hinzufügen', (table) => {
    const index = at ?? table.rows.length;
    const height = table.rows[Math.max(0, index - 1)] ?? 10;
    table.rows.splice(index, 0, height);
    table.cells.splice(
      index,
      0,
      table.cols.map(() => emptyTableCell()),
    );
  });
}

export function tableRemoveRow(id: string, at?: number): void {
  withItem(id, 'table', 'Zeile löschen', (table) => {
    if (table.rows.length <= 1) return;
    const index = at ?? table.rows.length - 1;
    table.rows.splice(index, 1);
    table.cells.splice(index, 1);
  });
}

export function tableAddColumn(id: string, at?: number): void {
  withItem(id, 'table', 'Spalte hinzufügen', (table) => {
    const index = at ?? table.cols.length;
    const width = table.cols[Math.max(0, index - 1)] ?? 20;
    table.cols.splice(index, 0, width);
    for (const row of table.cells) row.splice(index, 0, emptyTableCell());
  });
}

export function tableRemoveColumn(id: string, at?: number): void {
  withItem(id, 'table', 'Spalte löschen', (table) => {
    if (table.cols.length <= 1) return;
    const index = at ?? table.cols.length - 1;
    table.cols.splice(index, 1);
    for (const row of table.cells) row.splice(index, 1);
  });
}

/** Zeilen oder Spalten gleichmäßig verteilen (Phase 2.5). */
export function tableDistribute(id: string, axis: 'rows' | 'cols'): void {
  withItem(id, 'table', 'Gleichmäßig verteilen', (table) => {
    if (axis === 'rows') {
      const height = round1(table.height / table.rows.length);
      table.rows = table.rows.map(() => height);
    } else {
      const width = round1(table.width / table.cols.length);
      table.cols = table.cols.map(() => width);
    }
  });
}

export function tableSetCell(
  id: string,
  row: number,
  col: number,
  patch: Partial<TableCell>,
): void {
  withItem(id, 'table', 'Zelle ändern', (table) => {
    const cell = table.cells[row]?.[col];
    if (!cell) return;
    Object.assign(cell, patch);
  });
}

export function tableSetCellBorders(
  id: string,
  cells: { row: number; col: number }[],
  sides: ('top' | 'right' | 'bottom' | 'left')[],
  border: Border | undefined,
): void {
  withItem(id, 'table', 'Zellrahmen ändern', (table) => {
    for (const { row, col } of cells) {
      const cell = table.cells[row]?.[col];
      if (!cell) continue;
      for (const side of sides) {
        if (border) cell.borders[side] = border;
        else delete cell.borders[side];
      }
    }
  });
}

export function tableSetCellFill(
  id: string,
  cells: { row: number; col: number }[],
  fill: Color | undefined,
): void {
  withItem(id, 'table', 'Zellhintergrund ändern', (table) => {
    for (const { row, col } of cells) {
      const cell = table.cells[row]?.[col];
      if (!cell) continue;
      if (fill) cell.fill = fill;
      else delete cell.fill;
    }
  });
}

/** Zellen verbinden: die linke obere Zelle übernimmt den Bereich. */
export function tableMergeCells(id: string, cells: { row: number; col: number }[]): void {
  if (cells.length < 2) return;
  const rows = cells.map((cell) => cell.row);
  const cols = cells.map((cell) => cell.col);
  const top = Math.min(...rows);
  const left = Math.min(...cols);
  const span = { rows: Math.max(...rows) - top + 1, cols: Math.max(...cols) - left + 1 };
  withItem(id, 'table', 'Zellen verbinden', (table) => {
    const anchor = table.cells[top]?.[left];
    if (!anchor) return;
    anchor.span = span;
  });
}

export function tableSplitCell(id: string, row: number, col: number): void {
  withItem(id, 'table', 'Verbund aufheben', (table) => {
    const cell = table.cells[row]?.[col];
    if (!cell) return;
    delete cell.span;
  });
}

// ---------------------------------------------------------------------------
// Karofeld (Phase 2.8)
// ---------------------------------------------------------------------------

/**
 * Zeichen in die Kästchen schreiben: eine Zeile je Rasterzeile, ein Zeichen je
 * Kästchen (Phase 2.8). Leerzeichen bleiben leer.
 */
export function gridSetLabels(id: string, text: string): void {
  withItem(id, 'grid', 'Zeichen setzen', (grid) => {
    const labels = new Map<string, string>();
    text.split('\n').forEach((line, row) => {
      [...line].forEach((character, col) => {
        if (character !== ' ') labels.set(`${row}:${col}`, character);
      });
    });
    // Ausmalen und Farbe bleiben; nur die Zeichen werden neu gesetzt.
    const cells: GridCell[] = [];
    for (const cell of grid.cells) {
      const key = `${cell.row}:${cell.col}`;
      const label = labels.get(key);
      labels.delete(key);
      const next: GridCell = { ...cell };
      if (label) next.label = label;
      else delete next.label;
      if (next.state !== 'empty' || next.label !== undefined) cells.push(next);
    }
    for (const [key, label] of labels) {
      const [row, col] = key.split(':').map(Number) as [number, number];
      cells.push({ row, col, state: 'empty', label });
    }
    grid.cells = cells;
  });
}

/** Zustand eines Kästchens umschalten (leer, gefüllt, durchgestrichen). */
export function gridToggleCell(
  id: string,
  row: number,
  col: number,
  state: GridCell['state'],
  color?: Color,
): void {
  withItem(id, 'grid', 'Kästchen ändern', (grid) => {
    const index = grid.cells.findIndex((cell) => cell.row === row && cell.col === col);
    const next: GridCell = {
      row,
      col,
      state,
      ...(color ? { color } : {}),
      ...(index >= 0 && grid.cells[index]!.label ? { label: grid.cells[index]!.label } : {}),
    };
    if (index >= 0) grid.cells[index] = next;
    else grid.cells.push(next);
  });
}

/**
 * Ein Zeichen in ein Kästchen schreiben (oder mit `null` löschen). Ausmalen und
 * Farbe des Kästchens bleiben; ein leeres Kästchen ohne Zeichen verschwindet.
 */
export function gridSetCellLabel(id: string, row: number, col: number, label: string | null): void {
  const character = label ? [...label][0] : undefined;
  withItem(id, 'grid', character ? 'Zeichen setzen' : 'Zeichen löschen', (grid) => {
    const index = grid.cells.findIndex((cell) => cell.row === row && cell.col === col);
    const current = index >= 0 ? grid.cells[index]! : null;
    const next: GridCell = {
      row,
      col,
      state: current?.state ?? 'empty',
      ...(current?.color ? { color: current.color } : {}),
      ...(character ? { label: character } : {}),
    };
    const keep = next.state !== 'empty' || next.label !== undefined;
    if (index >= 0) {
      if (keep) grid.cells[index] = next;
      else grid.cells.splice(index, 1);
    } else if (keep) grid.cells.push(next);
  });
}

/** Text der Kästchen als mehrzeiliger String (für das Eigenschaften-Panel). */
export function gridLabelsToText(cells: readonly GridCell[]): string {
  if (cells.length === 0) return '';
  const rows = Math.max(...cells.map((cell) => cell.row)) + 1;
  const cols = Math.max(...cells.map((cell) => cell.col)) + 1;
  return Array.from({ length: rows }, (_, row) =>
    Array.from(
      { length: cols },
      (_, col) => cells.find((cell) => cell.row === row && cell.col === col)?.label ?? ' ',
    )
      .join('')
      .replace(/\s+$/, ''),
  )
    .join('\n')
    .replace(/\n+$/, '');
}

/** Eingabetext so, wie gridLabelsToText ihn liefern würde (Leerzeichen am Ende weg). */
export function normalizeGridText(text: string): string {
  return text
    .split('\n')
    .map((line) => line.replace(/\s+$/, ''))
    .join('\n')
    .replace(/\n+$/, '');
}

function round1(value: number): number {
  return Math.round(value * 10) / 10;
}
