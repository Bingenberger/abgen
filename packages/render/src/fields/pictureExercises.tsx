import type { TaskItem } from '@abgen/model';
import { cssMm } from '../units.js';
import { resolveColor, type RenderContext } from '../context.js';
import { contentScaleOf } from './scale.js';

/**
 * „Schreib das Wort zum Bild“ und „Wort und Bild verbinden“ (Wortlisten-Werkstatt,
 * Dezember 2026). Bilder kommen aus dem Bildlager des Dokuments.
 */

/** Kachel und Zeile – müssen zu `PICTURE_TILE_MM`/`MATCH_ROW_MM` im Generator passen. */
const TILE = 40;
const MATCH_ROW = 24;
const FONT = 5;
const BOX = 6;
/** Kleiner lässt sich nicht hineinschreiben: dann eine Schreiblinie für dieses Wort. */
const MIN_BOX = 4.5;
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

/** Bild aus dem Bildlager; fehlt es, im Editor ein gestrichelter Platzhalter, im Druck nichts. */
function Picture({
  assetId,
  x,
  y,
  width,
  height,
  context,
  stroke,
}: {
  assetId: string;
  x: number;
  y: number;
  width: number;
  height: number;
  context: RenderContext;
  stroke: string;
}) {
  const url = context.assetUrl?.(assetId);
  if (url) {
    return (
      <image
        href={url}
        x={round2(x)}
        y={round2(y)}
        width={round2(width)}
        height={round2(height)}
        preserveAspectRatio="xMidYMid meet"
      />
    );
  }
  if (context.mode !== 'edit') return null;
  return (
    <g className="ab-picture-missing">
      <rect
        x={round2(x)}
        y={round2(y)}
        width={round2(width)}
        height={round2(height)}
        fill="none"
        stroke={stroke}
        strokeWidth={0.3}
        strokeDasharray="1.5 1"
      />
      <text
        x={round2(x + width / 2)}
        y={round2(y + height / 2 + 1)}
        textAnchor="middle"
        fontSize={3}
        fill={stroke}
      >
        Bild fehlt
      </text>
    </g>
  );
}

export function PictureWriteField({ item, context }: { item: TaskItem; context: RenderContext }) {
  const { width, height } = frame(item);
  const stroke = resolveColor(context.document.styles.textColor, context.document.setup);
  const solutionColor = resolveColor('solution', context.document.setup);
  const columns = Math.max(1, Math.floor(width / TILE));
  const tile = width / columns;
  const wantsBoxes = (item.config as { lines?: boolean }).lines === false;
  const tiles: { index: number; assetId: string; word: string; slot: string }[] = [];
  for (const cell of item.resolved) {
    const match = /^w(\d+)\.img$/u.exec(cell.slot);
    if (!match) continue;
    const word = item.resolved.find((other) => other.slot === `w${match[1]}.word`);
    tiles.push({
      index: Number(match[1]),
      assetId: String(cell.value ?? ''),
      word: String(word?.value ?? ''),
      slot: `w${match[1]}.word`,
    });
  }
  tiles.sort((a, b) => a.index - b.index);

  return (
    <svg
      className="ab-math ab-picture-write"
      viewBox={`0 0 ${width} ${height}`}
      style={{ width: cssMm(width), height: cssMm(height) }}
    >
      {tiles.map((entry, k) => {
        const left = (k % columns) * tile;
        const top = Math.floor(k / columns) * TILE;
        const inner = tile - 6;
        const letters = [...entry.word];
        const box = Math.min(BOX, inner / Math.max(1, letters.length));
        const boxes = wantsBoxes && box >= MIN_BOX;
        const boxesLeft = left + (tile - box * letters.length) / 2;
        return (
          <g key={entry.slot}>
            <Picture
              assetId={entry.assetId}
              x={left + 3}
              y={top + 2}
              width={inner}
              height={26}
              context={context}
              stroke={stroke}
            />
            {boxes ? (
              letters.map((_, i) => (
                <rect
                  key={i}
                  className="ab-picture-box"
                  x={round2(boxesLeft + i * box)}
                  y={round2(top + 30)}
                  width={round2(box)}
                  height={round2(Math.max(box, 6))}
                  fill="none"
                  stroke={stroke}
                  strokeWidth={0.3}
                />
              ))
            ) : (
              <line
                className="ab-picture-line"
                x1={round2(left + 3)}
                y1={top + 36}
                x2={round2(left + tile - 3)}
                y2={top + 36}
                stroke={stroke}
                strokeWidth={0.3}
              />
            )}
            <text
              data-slot={entry.slot}
              x={round2(left + tile / 2)}
              y={top + 35}
              textAnchor="middle"
              fontSize={round2(
                Math.min(
                  FONT,
                  (boxes ? box * letters.length : inner) / (letters.length * CHAR || 1),
                ),
              )}
              letterSpacing={boxes ? round2(box - box * CHAR) : undefined}
              fill={solutionColor}
            >
              {showsSolution(context) ? entry.word : ''}
            </text>
          </g>
        );
      })}
    </svg>
  );
}

export function WordPictureMatchField({
  item,
  context,
}: {
  item: TaskItem;
  context: RenderContext;
}) {
  const { width, height } = frame(item);
  const stroke = resolveColor(context.document.styles.textColor, context.document.setup);
  const solutionColor = resolveColor('solution', context.document.setup);
  const slots = (prefix: string) =>
    item.resolved
      .filter((cell) => new RegExp(`^${prefix}\\d+$`, 'u').test(cell.slot))
      .sort((a, b) => Number(a.slot.slice(1)) - Number(b.slot.slice(1)));
  const left = slots('l');
  const right = slots('r');
  const solution = slots('m');
  const picture = MATCH_ROW - 4;
  const leftDot = picture + 10;
  const rightDot = Math.max(leftDot + 30, width * 0.6);
  const mid = (row: number) => row * MATCH_ROW + MATCH_ROW / 2;

  return (
    <svg
      className="ab-math ab-match"
      viewBox={`0 0 ${width} ${height}`}
      style={{ width: cssMm(width), height: cssMm(height) }}
    >
      {left.map((cell, i) => (
        <g key={cell.slot}>
          <Picture
            assetId={String(cell.value ?? '')}
            x={2}
            y={i * MATCH_ROW + 2}
            width={picture}
            height={picture}
            context={context}
            stroke={stroke}
          />
          <circle className="ab-match-dot" cx={leftDot} cy={mid(i)} r={1} fill={stroke} />
        </g>
      ))}
      {right.map((cell, j) => (
        <g key={cell.slot}>
          <circle className="ab-match-dot" cx={round2(rightDot)} cy={mid(j)} r={1} fill={stroke} />
          <text
            data-slot={cell.slot}
            x={round2(rightDot + 4)}
            y={round2(mid(j) + FONT * 0.35)}
            fontSize={FONT}
            fill={stroke}
          >
            {String(cell.value ?? '')}
          </text>
        </g>
      ))}
      {showsSolution(context)
        ? solution.map((cell, i) => (
            <line
              key={cell.slot}
              className="ab-match-solution"
              data-slot={cell.slot}
              x1={leftDot}
              y1={mid(i)}
              x2={round2(rightDot)}
              y2={mid(Number(cell.value))}
              stroke={solutionColor}
              strokeWidth={0.5}
            />
          ))
        : null}
    </svg>
  );
}
