import { useEffect, useRef, type KeyboardEvent } from 'react';
import type { GridItem } from '@abgen/model';
import { cssMm, gridGeometry } from '@abgen/render';
import { useEditorStore } from '../state/editorStore.js';
import { moveGridCursor, type GridCursorMove } from '../state/gridCursor.js';
import { useGridModeStore } from '../state/gridModeStore.js';
import { gridSetCellLabel, gridToggleCell } from '../state/tableActions.js';

export interface GridOverlayProps {
  item: GridItem;
}

const ARROWS: Record<string, GridCursorMove> = {
  ArrowRight: 'right',
  ArrowLeft: 'left',
  ArrowUp: 'up',
  ArrowDown: 'down',
};

/**
 * Kästchen eines Karofelds bedienen. „Schreiben“: Klick setzt den Cursor, Tippen
 * schreibt ein Zeichen je Kästchen (ein unsichtbares Eingabefeld hält den Fokus,
 * damit auf dem Tablet die Bildschirmtastatur erscheint und die Kürzel des
 * Editors nicht greifen). „Ausmalen“: Klick schaltet leer → gefüllt →
 * durchgestrichen → leer (Phase 2.8).
 */
export function GridOverlay({ item }: GridOverlayProps) {
  const geometry = gridGeometry(item);
  const mode = useGridModeStore((state) => state.mode);
  const stored = useGridModeStore((state) => state.cursor);
  const setCursor = useGridModeStore((state) => state.setCursor);
  const cursor = stored && stored.itemId === item.id ? stored : null;
  const input = useRef<HTMLInputElement | null>(null);
  const size = { rows: geometry.rows, cols: geometry.cols };
  const offset = (col: number) =>
    geometry.columnWidths.slice(0, col).reduce((sum, width) => sum + width, 0);
  const width = (col: number) => geometry.columnWidths[col] ?? item.cellWidth;
  const labelAt = (row: number, col: number) =>
    item.cells.find((cell) => cell.row === row && cell.col === col)?.label;

  useEffect(() => {
    if (cursor && document.activeElement !== input.current) input.current?.focus();
  }, [cursor]);

  const toggle = (row: number, col: number) => {
    const current = item.cells.find((cell) => cell.row === row && cell.col === col);
    const state =
      current?.state === 'filled' ? 'crossed' : current?.state === 'crossed' ? 'empty' : 'filled';
    gridToggleCell(item.id, row, col, state);
  };

  const go = (move: GridCursorMove, from = cursor) => {
    if (!from) return;
    setCursor({ itemId: item.id, ...moveGridCursor(from, move, size) });
  };

  /** Getippte Zeichen nacheinander in die Kästchen, Leerzeichen leert. */
  const write = (text: string) => {
    let at = cursor;
    if (!at) return;
    for (const character of [...text]) {
      gridSetCellLabel(item.id, at.row, at.col, character === ' ' ? null : character);
      at = { itemId: item.id, ...moveGridCursor(at, 'next', size) };
    }
    setCursor(at);
  };

  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (!cursor) return;
    const { row, col } = cursor;
    if ((event.ctrlKey || event.metaKey) && !event.altKey) {
      // Rückgängig/Wiederholen gelten auch beim Tippen ins Kästchen.
      const key = event.key.toLowerCase();
      if (key === 'z' || key === 'y') {
        event.preventDefault();
        if (key === 'y' || event.shiftKey) useEditorStore.getState().redo();
        else useEditorStore.getState().undo();
      }
      return;
    }
    const arrow = ARROWS[event.key];
    if (arrow) {
      event.preventDefault();
      go(arrow);
    } else if (event.key === 'Backspace') {
      event.preventDefault();
      if (labelAt(row, col)) {
        gridSetCellLabel(item.id, row, col, null);
        go('back');
      } else {
        const back = moveGridCursor(cursor, 'back', size);
        gridSetCellLabel(item.id, back.row, back.col, null);
        setCursor({ itemId: item.id, ...back });
      }
    } else if (event.key === 'Delete') {
      event.preventDefault();
      gridSetCellLabel(item.id, row, col, null);
    } else if (event.key === 'Enter') {
      event.preventDefault();
      go('newline');
    } else if (event.key === 'Escape') {
      // Nur das Schreiben beenden; das Feld bleibt ausgewählt.
      event.preventDefault();
      event.stopPropagation();
      setCursor(null);
      input.current?.blur();
    }
  };

  return (
    <div className="grid-overlay">
      {Array.from({ length: geometry.rows }, (_, row) =>
        Array.from({ length: geometry.cols }, (_, col) => (
          <button
            key={`${row}:${col}`}
            type="button"
            className="grid-cell-hit"
            style={{
              left: cssMm(offset(col)),
              top: cssMm(row * geometry.rowHeight),
              width: cssMm(width(col)),
              height: cssMm(geometry.rowHeight),
            }}
            data-cell={`${row}:${col}`}
            aria-label={`Kästchen ${row + 1}/${col + 1}`}
            onPointerDown={(event) => event.stopPropagation()}
            onClick={() => {
              if (mode === 'paint') toggle(row, col);
              else {
                setCursor({ itemId: item.id, row, col });
                input.current?.focus();
              }
            }}
          />
        )),
      )}
      {mode === 'write' && cursor ? (
        <div
          className="grid-cursor"
          aria-hidden="true"
          style={{
            left: cssMm(offset(cursor.col)),
            top: cssMm(cursor.row * geometry.rowHeight),
            width: cssMm(width(cursor.col)),
            height: cssMm(geometry.rowHeight),
          }}
        />
      ) : null}
      {mode === 'write' ? (
        <input
          ref={input}
          className="grid-input"
          aria-label="Zeichen ins Kästchen"
          autoComplete="off"
          autoCorrect="off"
          autoCapitalize="off"
          spellCheck={false}
          value=""
          style={
            cursor
              ? {
                  left: cssMm(offset(cursor.col)),
                  top: cssMm(cursor.row * geometry.rowHeight),
                }
              : undefined
          }
          onChange={(event) => {
            if (event.target.value) write(event.target.value);
          }}
          onKeyDown={onKeyDown}
          onBlur={() => {
            // Fokus anderswo (z. B. Eigenschaften): Cursor bleibt sichtbar, bis Esc oder Abwahl.
          }}
        />
      ) : null}
    </div>
  );
}
