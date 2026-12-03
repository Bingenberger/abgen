import type { Cell, TaskItem } from '@abgen/model';
import { cssMm } from '../units.js';
import { resolveColor, type RenderContext } from '../context.js';
import { contentScaleOf } from './scale.js';
import { cardLayout } from './language.js';

/**
 * Lückenwörter und ABC-Ordnen (Wortlisten-Werkstatt, Dezember 2026). Der Text erbt die
 * Schrift des Blattes.
 */

/** Zeilenhöhe – muss zu `GAP_ROW_MM` im Generator passen. */
const GAP_ROW = 14;
/** Ab dieser Breite zwei Spalten – wie `GAP_TWO_COLUMNS_MM`. */
const TWO_COLUMNS = 120;
/** Wortzeile und Linienabstand – wie `ABC_WORDS_MM`/`ABC_LINE_MM`. */
const ABC_WORDS = 14;
const ABC_LINE = 12;
const FONT = 5;
const MIN_FONT = 2.5;
/** Ungefähre Zeichenbreite relativ zur Schriftgröße. */
const CHAR = 0.6;
const NUMBER_WIDTH = 7;
/** Erste Grundlinie: mindestens 6 mm unter dem oberen Rand. */
const BASELINE = 9;

function round2(value: number): number {
  return Math.round(value * 100) / 100;
}

function showsSolution(context: RenderContext): boolean {
  return context.mode === 'solution' || context.mode === 'edit';
}

function frame(item: TaskItem) {
  const scale = contentScaleOf(item);
  return { width: round2(item.width / scale), height: round2(item.height / scale) };
}

const text = (cell: Cell) => String(cell.value ?? '');
/** Unterstriche je Lücke: Platz zum Schreiben, mindestens vier. */
const gapLength = (cell: Cell) => Math.max(4, [...text(cell)].length + 2);
const gapWidth = (cell: Cell, font: number) => gapLength(cell) * CHAR * font;
const partWidth = (cell: Cell, font: number) =>
  cell.role === 'solution' ? gapWidth(cell, font) : [...text(cell)].length * CHAR * font;

export function GapWordsField({ item, context }: { item: TaskItem; context: RenderContext }) {
  const { width, height } = frame(item);
  const stroke = resolveColor(context.document.styles.textColor, context.document.setup);
  const solutionColor = resolveColor('solution', context.document.setup);
  const columns = width >= TWO_COLUMNS ? 2 : 1;
  const columnWidth = width / columns;
  const words = new Map<number, Cell[]>();
  for (const cell of item.resolved) {
    const match = /^w(\d+)\.p(\d+)$/u.exec(cell.slot);
    if (!match) continue;
    const list = words.get(Number(match[1])) ?? [];
    list[Number(match[2])] = cell;
    words.set(Number(match[1]), list);
  }
  const ordered = [...words.entries()].sort(([a], [b]) => a - b).map(([, parts]) => parts);

  return (
    <svg
      className="ab-math ab-gaps"
      viewBox={`0 0 ${width} ${height}`}
      style={{ width: cssMm(width), height: cssMm(height) }}
    >
      {ordered.map((parts, index) => {
        const available = columnWidth - NUMBER_WIDTH - 3;
        const natural = parts.reduce((sum, part) => sum + partWidth(part, FONT), 0);
        const font = round2(Math.max(MIN_FONT, Math.min(FONT, (FONT * available) / natural)));
        return (
          <g
            key={index}
            className="ab-gap-word"
            transform={`translate(${round2((index % columns) * columnWidth)} ${
              Math.floor(index / columns) * GAP_ROW
            })`}
          >
            <text x={0.5} y={BASELINE} fontSize={4} fill={stroke}>
              {`${index + 1}.`}
            </text>
            <text x={NUMBER_WIDTH} y={BASELINE} fontSize={font} fill={stroke}>
              {parts.map((part) => {
                if (part.role !== 'solution') {
                  return (
                    <tspan key={part.slot} data-slot={part.slot}>
                      {text(part)}
                    </tspan>
                  );
                }
                // Lücke: Unterstriche, im Lösungsblatt die unterstrichene Lösung.
                return showsSolution(context) ? (
                  <tspan
                    key={part.slot}
                    className="ab-gap"
                    data-slot={part.slot}
                    textDecoration="underline"
                    fill={solutionColor}
                  >
                    {text(part)}
                  </tspan>
                ) : (
                  <tspan key={part.slot} className="ab-gap">
                    {'_'.repeat(gapLength(part))}
                    <tspan data-slot={part.slot} />
                  </tspan>
                );
              })}
            </text>
          </g>
        );
      })}
    </svg>
  );
}

export function AbcOrderField({ item, context }: { item: TaskItem; context: RenderContext }) {
  const { width, height } = frame(item);
  const stroke = resolveColor(context.document.styles.textColor, context.document.setup);
  const solutionColor = resolveColor('solution', context.document.setup);
  const bySlot = (prefix: string) =>
    item.resolved
      .filter((cell) => new RegExp(`^${prefix}\\d+$`, 'u').test(cell.slot))
      .sort((a, b) => Number(a.slot.slice(1)) - Number(b.slot.slice(1)));
  const given = bySlot('w');
  const order = bySlot('o');
  const layout = cardLayout(given.map(text), width - 2);
  const columns = width >= TWO_COLUMNS ? 2 : 1;
  const perColumn = Math.max(1, Math.ceil(order.length / columns));
  const columnWidth = width / columns;

  return (
    <svg
      className="ab-math ab-abc"
      viewBox={`0 0 ${width} ${height}`}
      style={{ width: cssMm(width), height: cssMm(height) }}
    >
      {given.map((cell, k) => (
        <g key={cell.slot} className="ab-abc-card" data-slot={cell.slot}>
          <rect
            x={round2(1 + layout.x[k]!)}
            y={2}
            width={layout.widths[k]}
            height={9}
            rx={1}
            fill="none"
            stroke={stroke}
            strokeWidth={0.3}
          />
          <text
            x={round2(1 + layout.x[k]! + layout.widths[k]! / 2)}
            y={8.2}
            textAnchor="middle"
            fontSize={layout.font}
            fill={stroke}
          >
            {text(cell)}
          </text>
        </g>
      ))}
      {order.map((cell, k) => {
        // Spaltenweise nummeriert: erst links von oben nach unten, dann rechts.
        const left = Math.floor(k / perColumn) * columnWidth;
        const lineY = ABC_WORDS + (k % perColumn) * ABC_LINE + ABC_LINE - 2;
        return (
          <g key={cell.slot}>
            <text x={round2(left + 0.5)} y={lineY - 1} fontSize={4} fill={stroke}>
              {`${k + 1}.`}
            </text>
            <line
              className="ab-abc-line"
              x1={round2(left + NUMBER_WIDTH)}
              y1={lineY}
              x2={round2(left + columnWidth - 3)}
              y2={lineY}
              stroke={stroke}
              strokeWidth={0.3}
            />
            <text
              data-slot={cell.slot}
              x={round2(left + NUMBER_WIDTH + 1)}
              y={lineY - 1}
              fontSize={FONT}
              fill={solutionColor}
            >
              {showsSolution(context) ? text(cell) : ''}
            </text>
          </g>
        );
      })}
    </svg>
  );
}
