import type { CSSProperties } from 'react';
import type { Border, TableItem } from '@abgen/model';
import { cssMm } from '../units.js';
import { fontStyle, lineWeight, resolveColor, type RenderContext } from '../context.js';
import { RichText } from './text.js';

function side(border: Border | undefined, context: RenderContext): string {
  if (!border || border.kind === 'none') return '0';
  const weight = lineWeight(border.weight ?? 0.3, context.document.setup);
  const color = resolveColor(border.color ?? '#1a1a1a', context.document.setup);
  return `${weight}mm ${border.kind === 'dashed' ? 'dashed' : 'solid'} ${color}`;
}

/** Tabelle mit Rahmen je Linie, Zellhintergrund und verbundenen Zellen (Phase 2.5). */
export function TableContent({ item, context }: { item: TableItem; context: RenderContext }) {
  const { styles, setup } = context.document;
  const covered = new Set<string>();

  const style: CSSProperties = {
    ...fontStyle(item.font, styles.defaultFont),
    fontSize: `${item.fontSize ?? styles.defaultFontSize}pt`,
    color: resolveColor(styles.textColor, setup),
  };

  return (
    <div className="ab-field ab-table" style={style}>
      <table
        style={{
          width: '100%',
          height: '100%',
          borderCollapse: 'collapse',
          tableLayout: 'fixed',
        }}
      >
        <colgroup>
          {item.cols.map((width, index) => (
            <col key={index} style={{ width: cssMm(width) }} />
          ))}
        </colgroup>
        <tbody>
          {item.rows.map((height, rowIndex) => (
            <tr key={rowIndex} style={{ height: cssMm(height) }}>
              {item.cols.map((_, colIndex) => {
                if (covered.has(`${rowIndex}:${colIndex}`)) return null;
                const cell = item.cells[rowIndex]?.[colIndex];
                const span = cell?.span;
                if (span) {
                  for (let row = rowIndex; row < rowIndex + span.rows; row += 1) {
                    for (let col = colIndex; col < colIndex + span.cols; col += 1) {
                      if (row !== rowIndex || col !== colIndex) covered.add(`${row}:${col}`);
                    }
                  }
                }
                return (
                  <td
                    key={colIndex}
                    rowSpan={span?.rows ?? 1}
                    colSpan={span?.cols ?? 1}
                    style={{
                      padding: cssMm(item.padding),
                      verticalAlign: 'top',
                      background: cell?.fill ? resolveColor(cell.fill, setup) : 'transparent',
                      borderTop: side(cell?.borders.top, context),
                      borderRight: side(cell?.borders.right, context),
                      borderBottom: side(cell?.borders.bottom, context),
                      borderLeft: side(cell?.borders.left, context),
                    }}
                  >
                    {cell ? <RichText doc={cell.content} context={context} /> : null}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
