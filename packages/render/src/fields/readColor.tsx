import type { TaskItem } from '@abgen/model';
import { cssMm } from '../units.js';
import { resolveColor, type RenderContext } from '../context.js';
import { contentScaleOf } from './scale.js';
import { phonicsPicturePath } from './phonicsPictures.js';

/**
 * Lesemalblatt (Dezember 2026): nummerierte Sätze, darunter Umrissbilder. Das
 * Lösungsblatt malt jedes Bild in der Farbe seines Satzes aus.
 */

/** Malfarben im Lösungsblatt. */
export const READ_COLOR_FILL: Record<string, string> = {
  rot: '#e53935',
  blau: '#1e88e5',
  gelb: '#fdd835',
  grün: '#43a047',
  braun: '#8d6e63',
  orange: '#fb8c00',
};

const FONT = 4.2;
const LINE = 7;
const MAX_PICTURE = 32;

function round2(value: number): number {
  return Math.round(value * 100) / 100;
}

function showsSolution(context: RenderContext): boolean {
  return context.mode === 'solution' || context.mode === 'edit';
}

/** Raster für `count` gleich große Bilder in `width` × `height`: größtmögliche Kante. */
export function pictureGrid(
  count: number,
  width: number,
  height: number,
): { cols: number; size: number } {
  let best = { cols: Math.max(1, count), size: 0 };
  for (let rows = 1; rows <= Math.max(1, count); rows += 1) {
    const cols = Math.ceil(count / rows);
    const size = Math.min(width / cols, height / rows, MAX_PICTURE);
    if (size > best.size) best = { cols, size };
  }
  return best;
}

export function ReadColorField({ item, context }: { item: TaskItem; context: RenderContext }) {
  const scale = contentScaleOf(item);
  const width = round2(item.width / scale);
  const height = round2(item.height / scale);
  const stroke = resolveColor(context.document.styles.textColor, context.document.setup);
  const sentences = item.resolved.filter((cell) => /^s\d+$/u.test(cell.slot));
  const words = item.resolved.filter((cell) => /^p\d+\.word$/u.test(cell.slot));
  const color = (index: number) => item.resolved.find((cell) => cell.slot === `p${index}.color`);
  const top = sentences.length * LINE + 4;
  const { cols, size } = pictureGrid(words.length, width, Math.max(10, height - top - 1));
  const cellWidth = width / cols;

  return (
    <svg
      className="ab-math ab-readcolor"
      viewBox={`0 0 ${width} ${height}`}
      style={{ width: cssMm(width), height: cssMm(height) }}
    >
      {sentences.map((cell, k) => (
        <text
          key={cell.slot}
          className="ab-readcolor-sentence"
          x={1}
          y={round2(6 + k * LINE)}
          fontSize={FONT}
          fill={stroke}
        >
          {`${k + 1}. ${String(cell.value)}`}
        </text>
      ))}
      {words.map((cell, j) => {
        const path = phonicsPicturePath(String(cell.value));
        if (!path) return null;
        const colorCell = color(j);
        const name = colorCell && showsSolution(context) ? colorCell.value : null;
        const fill = typeof name === 'string' ? READ_COLOR_FILL[name] : undefined;
        const x = (j % cols) * cellWidth + (cellWidth - size) / 2;
        const y = top + Math.floor(j / cols) * size;
        const inner = size * 0.84;
        return (
          <g
            key={cell.slot}
            className="ab-readcolor-picture"
            data-slot={colorCell?.slot}
            transform={`translate(${round2(x + (size - inner) / 2)} ${round2(y + (size - inner) / 2)}) scale(${round2(inner / 64)})`}
          >
            {fill ? <path d={path} fill={fill} fillOpacity={0.85} stroke="none" /> : null}
            <path
              d={path}
              fill="none"
              stroke={stroke}
              strokeWidth={1.8}
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </g>
        );
      })}
    </svg>
  );
}
