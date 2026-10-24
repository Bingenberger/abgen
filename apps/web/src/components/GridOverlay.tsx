import type { GridItem } from '@abgen/model';
import { cssMm, gridGeometry } from '@abgen/render';
import { gridToggleCell } from '../state/tableActions.js';

export interface GridOverlayProps {
  item: GridItem;
}

/**
 * Kästchen eines Karofelds anklicken: leer → gefüllt → durchgestrichen → leer
 * (Phase 2.8, „manuell Punkte setzen“).
 */
export function GridOverlay({ item }: GridOverlayProps) {
  const geometry = gridGeometry(item);
  const offset = (col: number) =>
    geometry.columnWidths.slice(0, col).reduce((sum, width) => sum + width, 0);

  const next = (row: number, col: number) => {
    const current = item.cells.find((cell) => cell.row === row && cell.col === col);
    const state =
      current?.state === 'filled' ? 'crossed' : current?.state === 'crossed' ? 'empty' : 'filled';
    gridToggleCell(item.id, row, col, state);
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
              width: cssMm(geometry.columnWidths[col] ?? item.cellWidth),
              height: cssMm(geometry.rowHeight),
            }}
            data-cell={`${row}:${col}`}
            aria-label={`Kästchen ${row + 1}/${col + 1}`}
            onPointerDown={(event) => event.stopPropagation()}
            onClick={() => next(row, col)}
          />
        )),
      )}
    </div>
  );
}
