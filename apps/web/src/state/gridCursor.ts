/** Lage des Schreib-Cursors in einem Karofeld (Zeile und Spalte, ab 0). */
export interface GridCursor {
  row: number;
  col: number;
}

export type GridCursorMove = 'right' | 'left' | 'up' | 'down' | 'next' | 'back' | 'newline';

/**
 * Cursor im Raster bewegen. Pfeile bleiben in ihrer Zeile bzw. Spalte;
 * „next“ (nach einem Zeichen) und „back“ (Rücktaste) laufen über das
 * Zeilenende hinaus; „newline“ springt an den Anfang der nächsten Zeile. Am
 * Rand des Rasters bleibt der Cursor stehen. Gezählt wird in Spalten, nicht in
 * mm – schmale Komma-Spalten zählen wie jede andere.
 */
export function moveGridCursor(
  cursor: GridCursor,
  move: GridCursorMove,
  size: { rows: number; cols: number },
): GridCursor {
  const lastRow = size.rows - 1;
  const lastCol = size.cols - 1;
  const { row, col } = cursor;
  switch (move) {
    case 'right':
      return { row, col: Math.min(lastCol, col + 1) };
    case 'left':
      return { row, col: Math.max(0, col - 1) };
    case 'up':
      return { row: Math.max(0, row - 1), col };
    case 'down':
      return { row: Math.min(lastRow, row + 1), col };
    case 'next':
      if (col < lastCol) return { row, col: col + 1 };
      return row < lastRow ? { row: row + 1, col: 0 } : cursor;
    case 'back':
      if (col > 0) return { row, col: col - 1 };
      return row > 0 ? { row: row - 1, col: lastCol } : cursor;
    case 'newline':
      return row < lastRow ? { row: row + 1, col: 0 } : cursor;
  }
}
