import { useEditor, EditorContent } from '@tiptap/react';
import type { Content } from '@tiptap/core';
import type { PMDoc, TableItem } from '@abgen/model';
import { cssMm, fontStyle, resolveColor, type RenderContext } from '@abgen/render';
import { useSelectionStore } from '../state/selectionStore.js';
import { tableSetCell } from '../state/tableActions.js';
import { textExtensions } from '../text/extensions.js';
import { useSpellStore } from '../state/spellStore.js';
import { useSpellcheckRefresh } from './useSpellcheckRefresh.js';

export interface TableOverlayProps {
  item: TableItem;
  context: RenderContext;
}

interface CellBox {
  row: number;
  col: number;
  x: number;
  y: number;
  width: number;
  height: number;
}

/** Lage aller Zellen in mm, verbundene Zellen zusammengefasst. */
export function cellBoxes(item: TableItem): CellBox[] {
  const boxes: CellBox[] = [];
  const covered = new Set<string>();
  let y = 0;
  item.rows.forEach((height, row) => {
    let x = 0;
    item.cols.forEach((width, col) => {
      if (!covered.has(`${row}:${col}`)) {
        const span = item.cells[row]?.[col]?.span;
        const spanWidth = span
          ? item.cols.slice(col, col + span.cols).reduce((sum, value) => sum + value, 0)
          : width;
        const spanHeight = span
          ? item.rows.slice(row, row + span.rows).reduce((sum, value) => sum + value, 0)
          : height;
        if (span) {
          for (let r = row; r < row + span.rows; r += 1) {
            for (let c = col; c < col + span.cols; c += 1) {
              if (r !== row || c !== col) covered.add(`${r}:${c}`);
            }
          }
        }
        boxes.push({ row, col, x, y, width: spanWidth, height: spanHeight });
      }
      x += width;
    });
    y += height;
  });
  return boxes;
}

/**
 * Zellen einer Tabelle markieren und beschriften (Phase 2.5). Die Flächen
 * liegen über dem Feld und reichen Klicks an die Markierung weiter.
 */
export function TableOverlay({ item, context }: TableOverlayProps) {
  const cells = useSelectionStore((state) => state.cells);
  const editingCell = useSelectionStore((state) => state.editingCell);
  const markCell = useSelectionStore((state) => state.markCell);
  const startCellEditing = useSelectionStore((state) => state.startCellEditing);
  const boxes = cellBoxes(item);

  return (
    <div className="table-overlay">
      {boxes.map((box) => {
        const marked = cells.some(
          (cell) => cell.itemId === item.id && cell.row === box.row && cell.col === box.col,
        );
        const editing =
          editingCell?.itemId === item.id &&
          editingCell.row === box.row &&
          editingCell.col === box.col;
        return (
          <div
            key={`${box.row}:${box.col}`}
            className={`table-cell-hit${marked ? ' is-marked' : ''}`}
            style={{
              left: cssMm(box.x),
              top: cssMm(box.y),
              width: cssMm(box.width),
              height: cssMm(box.height),
            }}
            data-cell={`${box.row}:${box.col}`}
            onPointerDown={(event) => {
              event.stopPropagation();
              markCell(item.id, box.row, box.col, event.shiftKey || event.ctrlKey);
            }}
            onDoubleClick={(event) => {
              event.stopPropagation();
              startCellEditing(item.id, box.row, box.col);
            }}
          >
            {editing ? (
              <CellEditor item={item} row={box.row} col={box.col} context={context} />
            ) : null}
          </div>
        );
      })}
    </div>
  );
}

function CellEditor({
  item,
  row,
  col,
  context,
}: {
  item: TableItem;
  row: number;
  col: number;
  context: RenderContext;
}) {
  const stopEditing = useSelectionStore((state) => state.clearCells);
  const cell = item.cells[row]?.[col];
  const { styles, setup } = context.document;

  const editor = useEditor({
    extensions: textExtensions({
      getSpeller: () => useSpellStore.getState().checker,
      getPersonal: () => useSpellStore.getState().personal,
    }),
    content: (cell?.content ?? {
      type: 'doc',
      content: [{ type: 'paragraph' }],
    }) as unknown as Content,
    autofocus: 'end',
    editorProps: {
      attributes: { class: 'ab-cell-edit', 'aria-label': `Zelle ${row + 1}/${col + 1}` },
      handleKeyDown: (_view, event) => {
        if (event.key === 'Escape') {
          event.preventDefault();
          stopEditing();
          return true;
        }
        return false;
      },
    },
    onUpdate: ({ editor: instance }) => {
      tableSetCell(item.id, row, col, { content: instance.getJSON() as unknown as PMDoc });
    },
  });
  useSpellcheckRefresh(editor);

  return (
    <div
      className="cell-editor"
      style={{
        padding: cssMm(item.padding),
        ...fontStyle(item.font, styles.defaultFont),
        fontSize: `${item.fontSize ?? styles.defaultFontSize}pt`,
        color: resolveColor(styles.textColor, setup),
      }}
      onPointerDown={(event) => event.stopPropagation()}
    >
      <EditorContent editor={editor} />
    </div>
  );
}
