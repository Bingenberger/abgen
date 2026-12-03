import type { Cell, TaskItem } from '@abgen/model';
import { cssMm } from '../units.js';
import { resolveColor, type RenderContext } from '../context.js';
import { contentScaleOf } from './scale.js';
import { cellLook, cellMap } from './task.js';

/**
 * Entdeckerpäckchen (Dezember 2026): fünf Aufgaben untereinander, darunter
 * „Was fällt dir auf?“ mit Schreiblinien. Das Lösungsblatt zeigt die Ergebnisse,
 * die Regel auf den Linien und kreist einen Musterbruch ein.
 */

/** Platz eines Päckchens – muss zu `packetSize` im Generator passen. */
const WIDTH = 54;
const packetHeight = (lines: number) => 40 + (lines > 0 ? 7 + lines * 8 : 0);
const ROW = 7;
const FIRST = 6;
const FONT = 4.2;
const QUESTION_Y = 44;
const RULE_FONT = 2.8;

function round2(value: number): number {
  return Math.round(value * 100) / 100;
}

/** Bricht `text` an Wortgrenzen in Zeilen zu höchstens `max` Zeichen um. */
export function wrapText(text: string, max: number): string[] {
  const lines: string[] = [];
  let current = '';
  for (const word of text.split(/\s+/u).filter(Boolean)) {
    if (current && current.length + 1 + word.length > max) {
      lines.push(current);
      current = word;
    } else {
      current = current ? `${current} ${word}` : word;
    }
  }
  if (current) lines.push(current);
  return lines;
}

function showsSolution(context: RenderContext): boolean {
  return context.mode === 'solution' || context.mode === 'edit';
}

export function DiscoveryPacketField({
  item,
  context,
}: {
  item: TaskItem;
  context: RenderContext;
}) {
  const scale = contentScaleOf(item);
  const width = round2(item.width / scale);
  const height = round2(item.height / scale);
  const cells = cellMap(item.resolved);
  const raw = (item.config as { writingLines?: unknown }).writingLines;
  const lines = typeof raw === 'number' ? Math.max(0, Math.min(3, Math.round(raw))) : 2;
  const cols = Math.max(1, Math.floor(width / WIDTH));
  const stroke = resolveColor(context.document.styles.textColor, context.document.setup);
  const solutionColor = resolveColor('solution', context.document.setup);
  const placeholder = cellLook(item).placeholder;
  const solution = showsSolution(context);
  const packetIds = [
    ...new Set(
      item.resolved.map((cell) => cell.slot.split('.')[0]!).filter((id) => /^p\d+$/u.test(id)),
    ),
  ].sort((p, q) => Number(p.slice(1)) - Number(q.slice(1)));

  const value = (cell: Cell | undefined) =>
    !cell || (cell.role === 'solution' && !solution) ? '' : String(cell.value ?? '');

  return (
    <svg
      className="ab-math ab-packet"
      viewBox={`0 0 ${width} ${height}`}
      style={{ width: cssMm(width), height: cssMm(height) }}
    >
      {packetIds.map((id, index) => {
        const cell = (name: string) => cells.get(`${id}.${name}`);
        const left = (index % cols) * WIDTH;
        const top = Math.floor(index / cols) * packetHeight(lines);
        const broken = cell('break');
        const brokenIndex = broken && solution ? Number(broken.value) : null;
        const rule = value(cell('rule'));
        const ruleLines = rule ? wrapText(rule, 36) : [];
        return (
          <g key={id} className="ab-packet-unit" transform={`translate(${left} ${top})`}>
            {Array.from({ length: 5 }, (_, k) => {
              const y = FIRST + k * ROW;
              const result = cell(`t${k}.result`);
              const shown = value(result);
              return (
                <g key={k} className="ab-packet-task">
                  <text x={11} y={y} textAnchor="end" fontSize={FONT} fill={stroke}>
                    {value(cell(`t${k}.a`))}
                  </text>
                  <text x={14} y={y} textAnchor="middle" fontSize={FONT} fill={stroke}>
                    {value(cell(`t${k}.op`))}
                  </text>
                  <text x={22} y={y} textAnchor="end" fontSize={FONT} fill={stroke}>
                    {value(cell(`t${k}.b`))}
                  </text>
                  <text x={24.6} y={y} textAnchor="middle" fontSize={FONT} fill={stroke}>
                    =
                  </text>
                  <g data-slot={result?.slot}>
                    {shown ? (
                      <text x={32.6} y={y} textAnchor="middle" fontSize={FONT} fill={solutionColor}>
                        {shown}
                      </text>
                    ) : placeholder === 'box' ? (
                      <rect
                        x={27.6}
                        y={round2(y - FONT - 0.4)}
                        width={10}
                        height={FONT + 1.8}
                        fill="none"
                        stroke={stroke}
                        strokeWidth={0.25}
                      />
                    ) : placeholder === 'line' ? (
                      <line
                        x1={27.6}
                        y1={y + 0.8}
                        x2={37.6}
                        y2={y + 0.8}
                        stroke={stroke}
                        strokeWidth={0.25}
                      />
                    ) : null}
                  </g>
                  {brokenIndex === k ? (
                    <ellipse
                      className="ab-packet-break"
                      cx={20}
                      cy={round2(y - 1.4)}
                      rx={21}
                      ry={3.6}
                      fill="none"
                      stroke={solutionColor}
                      strokeWidth={0.4}
                    />
                  ) : null}
                </g>
              );
            })}
            {lines > 0 ? (
              <>
                <text x={1} y={QUESTION_Y} fontSize={3.4} fill={stroke}>
                  Was fällt dir auf?
                </text>
                {Array.from({ length: lines }, (_, j) => (
                  <line
                    key={j}
                    className="ab-packet-line"
                    x1={1}
                    y1={QUESTION_Y + (j + 1) * 8 - 1}
                    x2={WIDTH - 3}
                    y2={QUESTION_Y + (j + 1) * 8 - 1}
                    stroke={stroke}
                    strokeWidth={0.25}
                  />
                ))}
                {ruleLines.map((text, j) => (
                  <text
                    key={j}
                    x={1.5}
                    // Ab der ersten Schreiblinie, enger gesetzt; jede zweite Zeile sitzt auf einer Linie.
                    y={round2(QUESTION_Y + 6.6 + j * 4)}
                    fontSize={RULE_FONT}
                    fill={solutionColor}
                  >
                    {text}
                  </text>
                ))}
              </>
            ) : null}
          </g>
        );
      })}
    </svg>
  );
}
