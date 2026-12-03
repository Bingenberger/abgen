import type { TaskItem } from '@abgen/model';
import { cssMm } from '../units.js';
import { resolveColor, type RenderContext } from '../context.js';
import { contentScaleOf } from './scale.js';
import { cellMap } from './task.js';

/**
 * Rechenrahmen (Dezember 2026): je Stange zehn Kugeln, fünf rot und fünf weiß.
 * „Ablesen“ zeigt die Kugeln nach links geschoben; „Einzeichnen“ zeigt Umrisse
 * zum Anmalen, das Lösungsblatt malt die gesuchten Kugeln aus.
 */

/** Platz eines Rahmens in mm – muss zu `abacusCell` im Generator passen. */
const CELL_WIDTH = 66;
const cellHeight = (size: 20 | 100) => (size === 100 ? 54 : 18);
const FRAME_WIDTH = 52;
const ROD_GAP = 4.6;
const EDGE = 2.8;
const RADIUS = 1.65;
const PITCH = 3.5;
/** Kleine Lücke nach der fünften Kugel (Kraft der Fünf). */
const FIVE_GAP = 0.8;
const RED = '#c0392b';

/** Kugeln je Stange: stangenweise von oben aufgefüllt. */
export function abacusBeads(value: number, size: 20 | 100): number[] {
  const rods = size / 10;
  return Array.from({ length: rods }, (_, rod) => Math.max(0, Math.min(10, value - rod * 10)));
}

function round2(value: number): number {
  return Math.round(value * 100) / 100;
}

/** Mittelpunkt der Kugel `k` (0–9): links geschoben oder rechts in Ruhe. */
function beadX(k: number, pushed: boolean): number {
  if (pushed) return EDGE + RADIUS + k * PITCH + (k >= 5 ? FIVE_GAP : 0);
  return FRAME_WIDTH - EDGE - RADIUS - (9 - k) * PITCH - (k < 5 ? FIVE_GAP : 0);
}

function showsSolution(context: RenderContext): boolean {
  return context.mode === 'solution' || context.mode === 'edit';
}

export function AbacusField({ item, context }: { item: TaskItem; context: RenderContext }) {
  const scale = contentScaleOf(item);
  const width = round2(item.width / scale);
  const height = round2(item.height / scale);
  const cells = cellMap(item.resolved);
  const size: 20 | 100 = cells.get('size')?.value === 100 ? 100 : 20;
  const rods = size / 10;
  const cell = { width: CELL_WIDTH, height: cellHeight(size) };
  const cols = Math.max(1, Math.floor(width / cell.width));
  const stroke = resolveColor(context.document.styles.textColor, context.document.setup);
  const solution = resolveColor('solution', context.document.setup);
  const draw = (item.config as { taskType?: string }).taskType === 'draw';
  const frameHeight = EDGE * 2 + (rods - 1) * ROD_GAP;
  const tasks = item.resolved.filter((c) => /^t\d+\.value$/u.test(c.slot));

  return (
    <svg
      className="ab-math ab-abacus"
      viewBox={`0 0 ${width} ${height}`}
      style={{ width: cssMm(width), height: cssMm(height) }}
    >
      {tasks.map((task, index) => {
        const value = Number(task.value);
        const beads = abacusBeads(value, size);
        const left = (index % cols) * cell.width;
        const top = Math.floor(index / cols) * cell.height;
        const reveal = task.role !== 'solution' || showsSolution(context);
        // Einzeichnen: im Arbeitsblatt nichts geschoben, im Lösungsblatt angemalt.
        const shownBeads = draw && !showsSolution(context) ? beads.map(() => 0) : beads;
        const middle = frameHeight / 2;
        return (
          <g
            key={task.slot}
            className="ab-abacus-frame"
            transform={`translate(${round2(left + 0.5)} ${round2(top + 0.5)})`}
          >
            <rect
              x={0}
              y={0}
              width={FRAME_WIDTH}
              height={round2(frameHeight)}
              rx={1}
              fill="none"
              stroke={stroke}
              strokeWidth={0.5}
            />
            {beads.map((_, rod) => {
              const y = round2(EDGE + rod * ROD_GAP);
              const pushedCount = shownBeads[rod]!;
              return (
                <g key={rod}>
                  <line
                    className="ab-abacus-rod"
                    x1={0}
                    y1={y}
                    x2={FRAME_WIDTH}
                    y2={y}
                    stroke={stroke}
                    strokeWidth={0.3}
                  />
                  {Array.from({ length: 10 }, (_, k) => {
                    const pushed = k < pushedCount;
                    // Einzeichnen: Umrisse; angemalt in der Lösungsfarbe.
                    const fill = draw ? (pushed ? solution : '#ffffff') : k < 5 ? RED : '#ffffff';
                    return (
                      <circle
                        key={k}
                        className={pushed ? 'ab-abacus-bead is-pushed' : 'ab-abacus-bead'}
                        cx={round2(beadX(k, draw || pushed))}
                        cy={y}
                        r={RADIUS}
                        fill={fill}
                        stroke={stroke}
                        strokeWidth={0.25}
                      />
                    );
                  })}
                </g>
              );
            })}
            <g data-slot={task.slot}>
              {reveal ? (
                <text
                  x={FRAME_WIDTH + 6.5}
                  y={round2(middle + 1.5)}
                  textAnchor="middle"
                  fontSize={4.2}
                  fill={task.role === 'solution' ? solution : stroke}
                >
                  {value}
                </text>
              ) : (
                <rect
                  x={FRAME_WIDTH + 2}
                  y={round2(middle - 3.5)}
                  width={9}
                  height={7}
                  fill="none"
                  stroke={stroke}
                  strokeWidth={0.25}
                />
              )}
            </g>
          </g>
        );
      })}
    </svg>
  );
}
