import type { TaskItem } from '@abgen/model';
import { cssMm } from '../units.js';
import { resolveColor, type RenderContext } from '../context.js';
import { contentScaleOf } from './scale.js';

/**
 * Silbenteppich und Satzpuzzle (Dezember 2026). Der Text erbt die Schrift des
 * Blattes (etwa die Grundschrift).
 */

/** Kästchen des Silbenteppichs – muss zu `SYLLABLE_CELL` im Generator passen. */
const CARPET = { width: 20, height: 12 };
/** Höhe eines Satzes – muss zu `SENTENCE_ROW_MM` im Generator passen. */
const SENTENCE_ROW = 22;
const CARD_FONT = 4.6;
const MIN_CARD_FONT = 2;
const CARD_GAP = 2;
const CARD_PAD = 3;
/** Ungefähre Zeichenbreite relativ zur Schriftgröße. */
const CHAR = 0.6;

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

export function SyllableCarpetField({ item, context }: { item: TaskItem; context: RenderContext }) {
  const { width, height } = frame(item);
  const stroke = resolveColor(context.document.styles.textColor, context.document.setup);
  const [cols, rows] = String(item.resolved.find((cell) => cell.slot === 'size')?.value ?? '0x0')
    .split('x')
    .map((part) => Number(part) || 0) as [number, number];
  const cells = item.resolved.filter((cell) => /^c\d+_\d+$/u.test(cell.slot));
  return (
    <svg
      className="ab-math ab-carpet"
      viewBox={`0 0 ${width} ${height}`}
      style={{ width: cssMm(width), height: cssMm(height) }}
    >
      {/* Jede zweite Zeile hell hinterlegt: hilft, in der Zeile zu bleiben. */}
      {Array.from({ length: rows }, (_, r) =>
        r % 2 === 1 ? (
          <rect
            key={r}
            className="ab-carpet-stripe"
            x={0.2}
            y={r * CARPET.height + 0.2}
            width={cols * CARPET.width}
            height={CARPET.height}
            fill="#eef3fa"
          />
        ) : null,
      )}
      {cells.map((cell) => {
        const [r, c] = cell.slot.slice(1).split('_').map(Number) as [number, number];
        const x = c * CARPET.width + 0.2;
        const y = r * CARPET.height + 0.2;
        return (
          <g key={cell.slot} className="ab-carpet-cell" data-slot={cell.slot}>
            <rect
              x={x}
              y={y}
              width={CARPET.width}
              height={CARPET.height}
              fill="none"
              stroke={stroke}
              strokeWidth={0.25}
            />
            <text
              x={round2(x + CARPET.width / 2)}
              y={round2(y + CARPET.height / 2 + 2)}
              textAnchor="middle"
              fontSize={5.5}
              fill={stroke}
            >
              {String(cell.value ?? '')}
            </text>
          </g>
        );
      })}
    </svg>
  );
}

/** Lage und Größe der Wortkärtchen in einer Breite von `available` mm. */
export function cardLayout(
  words: readonly string[],
  available: number,
): { font: number; x: number[]; widths: number[] } {
  const letters = words.reduce((sum, word) => sum + word.length, 0);
  const fixed = words.length * CARD_PAD + Math.max(0, words.length - 1) * CARD_GAP;
  const fitting = letters ? (available - fixed) / (letters * CHAR) : CARD_FONT;
  const font = round2(Math.max(MIN_CARD_FONT, Math.min(CARD_FONT, fitting)));
  const widths = words.map((word) => round2(word.length * CHAR * font + CARD_PAD));
  const x: number[] = [];
  let position = 0;
  for (const w of widths) {
    x.push(round2(position));
    position += w + CARD_GAP;
  }
  return { font, x, widths };
}

export function SentencePuzzleField({ item, context }: { item: TaskItem; context: RenderContext }) {
  const { width, height } = frame(item);
  const stroke = resolveColor(context.document.styles.textColor, context.document.setup);
  const solutionColor = resolveColor('solution', context.document.setup);
  const ids = [
    ...new Set(
      item.resolved.map((cell) => cell.slot.split('.')[0]!).filter((id) => /^s\d+$/u.test(id)),
    ),
  ].sort((p, q) => Number(p.slice(1)) - Number(q.slice(1)));
  const left = 6;

  return (
    <svg
      className="ab-math ab-puzzle"
      viewBox={`0 0 ${width} ${height}`}
      style={{ width: cssMm(width), height: cssMm(height) }}
    >
      {ids.map((id, index) => {
        const words = item.resolved.filter((cell) =>
          new RegExp(`^${id}\\.w\\d+$`, 'u').test(cell.slot),
        );
        const solution = item.resolved.find((cell) => cell.slot === `${id}.solution`);
        const layout = cardLayout(
          words.map((word) => String(word.value ?? '')),
          width - left - 2,
        );
        return (
          <g key={id} transform={index ? `translate(0 ${index * SENTENCE_ROW})` : undefined}>
            <text x={0.5} y={7.3} fontSize={4} fill={stroke}>
              {`${index + 1}.`}
            </text>
            {words.map((word, k) => (
              <g key={word.slot} className="ab-puzzle-card" data-slot={word.slot}>
                <rect
                  x={round2(left + layout.x[k]!)}
                  y={1.5}
                  width={layout.widths[k]}
                  height={8}
                  rx={1}
                  fill="none"
                  stroke={stroke}
                  strokeWidth={0.3}
                />
                <text
                  x={round2(left + layout.x[k]! + layout.widths[k]! / 2)}
                  y={7.2}
                  textAnchor="middle"
                  fontSize={layout.font}
                  fill={stroke}
                >
                  {String(word.value ?? '')}
                </text>
              </g>
            ))}
            <line
              className="ab-puzzle-line"
              x1={left}
              y1={19}
              x2={width - 2}
              y2={19}
              stroke={stroke}
              strokeWidth={0.3}
            />
            <text
              data-slot={solution?.slot}
              x={left + 1}
              y={18.2}
              fontSize={CARD_FONT}
              fill={solutionColor}
            >
              {solution && showsSolution(context) ? String(solution.value ?? '') : ''}
            </text>
          </g>
        );
      })}
    </svg>
  );
}
