import type { TaskItem } from '@abgen/model';
import { cssMm } from '../units.js';
import { resolveColor, type RenderContext } from '../context.js';
import { contentScaleOf } from './scale.js';

/**
 * Kästchenmuster (Dezember 2026): Karo zu 5 mm mit Spiegelachse oder Band.
 * Vorgegebene Kästchen sind grau gefüllt, gesuchte erscheinen im Lösungsblatt.
 */

/** Kästchengröße – muss zu `GRID_PATTERN_CELL` im Generator passen. */
const CELL = 5;
const FILL = '#7a7a7a';

function round2(value: number): number {
  return Math.round(value * 100) / 100;
}

function showsSolution(context: RenderContext): boolean {
  return context.mode === 'solution' || context.mode === 'edit';
}

export function GridPatternField({ item, context }: { item: TaskItem; context: RenderContext }) {
  const scale = contentScaleOf(item);
  const width = round2(item.width / scale);
  const height = round2(item.height / scale);
  const value = (slot: string) => item.resolved.find((cell) => cell.slot === slot)?.value;
  const [cols, rows] = String(value('size') ?? '0x0')
    .split('x')
    .map((part) => Number(part) || 0) as [number, number];
  const stroke = resolveColor(context.document.styles.textColor, context.document.setup);
  const solution = resolveColor('solution', context.document.setup);
  const axis = String(value('axis') ?? '');
  const band = value('band');
  const filled = item.resolved.filter(
    (cell) => /^c\d+_\d+$/u.test(cell.slot) && (cell.role !== 'solution' || showsSolution(context)),
  );
  const gridWidth = cols * CELL;
  const gridHeight = rows * CELL;
  const line = (x1: number, y1: number, x2: number, y2: number, k: string) => (
    <line
      key={k}
      className="ab-grid-line"
      x1={x1}
      y1={y1}
      x2={x2}
      y2={y2}
      stroke="#9a9a9a"
      strokeWidth={0.15}
    />
  );

  return (
    <svg
      className="ab-math ab-grid-pattern"
      // Karo bleibt auch im handgezeichneten Stil gerade.
      data-ab-straight=""
      viewBox={`0 0 ${width} ${height}`}
      style={{ width: cssMm(width), height: cssMm(height) }}
    >
      {filled.map((cell) => {
        const [r, c] = cell.slot.slice(1).split('_').map(Number) as [number, number];
        const isSolution = cell.role === 'solution';
        return (
          <rect
            key={cell.slot}
            className={isSolution ? 'ab-grid-filled is-solution' : 'ab-grid-filled'}
            x={c * CELL}
            y={r * CELL}
            width={CELL}
            height={CELL}
            fill={isSolution ? solution : FILL}
            fillOpacity={isSolution ? 0.75 : 1}
          />
        );
      })}
      {Array.from({ length: cols + 1 }, (_, c) => line(c * CELL, 0, c * CELL, gridHeight, `v${c}`))}
      {Array.from({ length: rows + 1 }, (_, r) => line(0, r * CELL, gridWidth, r * CELL, `h${r}`))}
      {band
        ? (() => {
            const [top, bandHeight] = String(band).split(':').map(Number) as [number, number];
            return (
              <rect
                className="ab-grid-band"
                x={0}
                y={top * CELL}
                width={gridWidth}
                height={bandHeight * CELL}
                fill="none"
                stroke={stroke}
                strokeWidth={0.5}
              />
            );
          })()
        : null}
      {axis
        ? (() => {
            const at = Number(axis.slice(1)) * CELL;
            const vertical = axis.startsWith('v');
            return (
              <line
                className="ab-grid-axis"
                x1={vertical ? at : -1}
                y1={vertical ? -1 : at}
                x2={vertical ? at : gridWidth + 1}
                y2={vertical ? gridHeight + 1 : at}
                stroke="#c0392b"
                strokeWidth={0.7}
              />
            );
          })()
        : null}
    </svg>
  );
}
