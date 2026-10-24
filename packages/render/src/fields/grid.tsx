import type { GridItem, Mm } from '@abgen/model';
import { fontStyle, lineWeight, resolveColor, type RenderContext } from '../context.js';

export interface GridGeometry {
  cols: number;
  rows: number;
  /** Breite je Spalte (schmale Spalten für Komma und Klammern sind halb so breit). */
  columnWidths: Mm[];
  rowHeight: Mm;
}

/** Spalten und Zeilen eines Karofelds (Phase 2.8). */
export function gridGeometry(item: GridItem): GridGeometry {
  const narrow = new Set(item.narrowColumns ?? []);
  const cols = item.cols ?? Math.max(1, Math.floor(item.width / item.cellWidth));
  const rows = item.rows ?? Math.max(1, Math.floor(item.height / item.cellHeight));
  const columnWidths = Array.from({ length: cols }, (_, index) =>
    narrow.has(index) ? item.cellWidth / 2 : item.cellWidth,
  );
  return { cols, rows, columnWidths, rowHeight: item.cellHeight };
}

function columnOffset(widths: Mm[], index: number): Mm {
  return widths.slice(0, index).reduce((sum, width) => sum + width, 0);
}

/**
 * Karofeld: Kästchen, Punkte, Kreise, Achtecke oder isometrisches Raster,
 * optional mit einem Zeichen je Kästchen und Lösungsstrich (Phase 2.8).
 */
export function GridContent({ item, context }: { item: GridItem; context: RenderContext }) {
  const { setup, styles } = context.document;
  const geometry = gridGeometry(item);
  const ink = resolveColor(item.stroke?.color ?? '#6b7280', setup);
  const thin = lineWeight(item.stroke?.weight ?? 0.25, setup);
  const thick = lineWeight((item.stroke?.weight ?? 0.25) * 2.5, setup);
  const totalWidth = columnOffset(geometry.columnWidths, geometry.cols);
  const totalHeight = geometry.rows * geometry.rowHeight;
  const fill = item.cellColor ? resolveColor(item.cellColor, setup) : 'none';
  const cellsByKey = new Map(item.cells.map((cell) => [`${cell.row}:${cell.col}`, cell]));

  const cellRects: React.ReactNode[] = [];
  for (let row = 0; row < geometry.rows; row += 1) {
    for (let col = 0; col < geometry.cols; col += 1) {
      const x = columnOffset(geometry.columnWidths, col);
      const y = row * geometry.rowHeight;
      const width = geometry.columnWidths[col]!;
      const cell = cellsByKey.get(`${row}:${col}`);
      const cellFill = cell?.color ? resolveColor(cell.color, setup) : fill;

      if (item.display === 'squares' || item.display === 'octagons') {
        cellRects.push(
          <rect
            key={`c-${row}-${col}`}
            x={x}
            y={y}
            width={width}
            height={geometry.rowHeight}
            fill={cell?.state === 'filled' ? resolveColor(cell.color ?? 'accent', setup) : cellFill}
            stroke={ink}
            strokeWidth={thin}
            rx={item.display === 'octagons' ? Math.min(width, geometry.rowHeight) * 0.22 : 0}
          />,
        );
      } else if (item.display === 'circles') {
        cellRects.push(
          <circle
            key={`c-${row}-${col}`}
            cx={x + width / 2}
            cy={y + geometry.rowHeight / 2}
            r={Math.min(width, geometry.rowHeight) / 2 - thin}
            fill={cell?.state === 'filled' ? resolveColor(cell.color ?? 'accent', setup) : cellFill}
            stroke={ink}
            strokeWidth={thin}
          />,
        );
      } else if (item.display === 'dots') {
        cellRects.push(<circle key={`c-${row}-${col}`} cx={x} cy={y} r={thin * 2} fill={ink} />);
      }

      if (cell?.state === 'crossed') {
        cellRects.push(
          <g key={`x-${row}-${col}`} stroke={ink} strokeWidth={thin}>
            <line x1={x} y1={y} x2={x + width} y2={y + geometry.rowHeight} />
            <line x1={x + width} y1={y} x2={x} y2={y + geometry.rowHeight} />
          </g>,
        );
      }

      if (cell?.label) {
        cellRects.push(
          <text
            key={`t-${row}-${col}`}
            x={x + width / 2}
            y={y + geometry.rowHeight / 2}
            textAnchor="middle"
            dominantBaseline="central"
            style={{
              ...fontStyle(item.font, styles.defaultFont),
              fontSize: `${(item.fontSize ?? styles.defaultFontSize) * 0.353}mm`,
            }}
            fill={resolveColor(styles.textColor, setup)}
          >
            {cell.label}
          </text>,
        );
      }
    }
  }

  return (
    <div className="ab-field ab-grid">
      <svg
        viewBox={`0 0 ${Math.max(totalWidth, 1)} ${Math.max(totalHeight, 1)}`}
        width="100%"
        height="100%"
        preserveAspectRatio="xMinYMin meet"
        aria-hidden="true"
      >
        {item.display === 'iso' ? (
          <IsoGrid
            width={totalWidth}
            height={totalHeight}
            step={item.cellWidth}
            color={ink}
            weight={thin}
          />
        ) : (
          cellRects
        )}

        {item.thickBorder ? (
          <rect
            x={thick / 2}
            y={thick / 2}
            width={Math.max(totalWidth - thick, 0)}
            height={Math.max(totalHeight - thick, 0)}
            fill="none"
            stroke={ink}
            strokeWidth={thick}
          />
        ) : null}

        {item.solutionRule && item.solutionRule !== 'none' ? (
          <g stroke={ink} strokeWidth={thick}>
            <line x1={0} y1={totalHeight - thick} x2={totalWidth} y2={totalHeight - thick} />
            {item.solutionRule === 'double' ? (
              <line
                x1={0}
                y1={totalHeight - thick * 3}
                x2={totalWidth}
                y2={totalHeight - thick * 3}
              />
            ) : null}
          </g>
        ) : null}
      </svg>
    </div>
  );
}

/** Isometrisches Raster (Dreiecke) für Geometrieaufgaben. */
function IsoGrid({
  width,
  height,
  step,
  color,
  weight,
}: {
  width: Mm;
  height: Mm;
  step: Mm;
  color: string;
  weight: Mm;
}) {
  const lines: React.ReactNode[] = [];
  const diagonal = step * Math.tan(Math.PI / 3);
  for (let y = 0; y <= height; y += step) {
    lines.push(<line key={`h-${y}`} x1={0} y1={y} x2={width} y2={y} />);
  }
  for (let x = -height; x <= width + height; x += step) {
    lines.push(<line key={`a-${x}`} x1={x} y1={0} x2={x + diagonal} y2={height} />);
    lines.push(<line key={`b-${x}`} x1={x} y1={0} x2={x - diagonal} y2={height} />);
  }
  return (
    <g stroke={color} strokeWidth={weight} fill="none">
      {lines}
    </g>
  );
}
