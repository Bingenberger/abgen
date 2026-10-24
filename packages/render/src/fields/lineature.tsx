import type { Grade, LinedTextItem, Mm } from '@abgen/model';
import { cssMm, ptToMm } from '../units.js';
import { lineWeight, resolveColor, type RenderContext } from '../context.js';
import { RichText, textBoxStyle } from './text.js';

/**
 * Grundhöhe einer Schreibzeile je Klassenstufe in mm (Ober-, Mittel- und
 * Unterband zusammen). Klasse 1 schreibt groß, Klasse 4 klein.
 */
export const GRADE_ROW_HEIGHT: Record<Grade, Mm> = { 1: 12, 2: 10, 3: 8, 4: 6 };

export interface LineatureRow {
  /** Oberkante der Zeile, relativ zum Feld. */
  top: Mm;
  /** Oberlinie (Beginn des Oberbands). */
  ascender: Mm;
  /** Mittellinie (Beginn des Mittelbands, x-Höhe). */
  xHeight: Mm;
  /** Grundlinie. */
  baseline: Mm;
  /** Unterlinie (Ende des Unterbands). */
  descender: Mm;
  height: Mm;
}

export interface LineatureGeometry {
  rows: LineatureRow[];
  rowHeight: Mm;
  /** Anteile von Ober-, Mittel- und Unterband. */
  zones: [number, number, number];
}

function zonesFor(ratio: LinedTextItem['ratio']): [number, number, number] {
  switch (ratio) {
    case '1:1:1':
      return [1, 1, 1];
    case '1:2:1':
      return [1, 2, 1];
    default:
      // „auto“ und „font“ folgen den üblichen Schulheften: Mittelband halb so
      // hoch wie die Gesamtzeile.
      return [1, 2, 1];
  }
}

/**
 * Zeilen einer Lineatur berechnen (Phase 2.7). `lineHeightPercent` streckt die
 * Grundhöhe der Klassenstufe; `ratio: "font"` leitet sie aus der Schriftgröße ab.
 */
export function lineatureGeometry(
  item: LinedTextItem,
  options: { fontSizePt: number } = { fontSizePt: 16 },
): LineatureGeometry {
  const zones = zonesFor(item.ratio);
  const base =
    item.ratio === 'font' ? ptToMm(options.fontSizePt) * 2 : GRADE_ROW_HEIGHT[item.grade];
  const rowHeight = Math.round(((base * item.lineHeightPercent) / 100) * 10) / 10;
  const total = zones[0] + zones[1] + zones[2];
  const rowCount = Math.max(1, Math.floor(item.height / rowHeight));
  const rows: LineatureRow[] = [];
  for (let index = 0; index < rowCount; index += 1) {
    const top = Math.round(index * rowHeight * 10) / 10;
    const ascender = top;
    const xHeight = round1(top + (rowHeight * zones[0]) / total);
    const baseline = round1(top + (rowHeight * (zones[0] + zones[1])) / total);
    const descender = round1(top + rowHeight);
    rows.push({ top, ascender, xHeight, baseline, descender, height: rowHeight });
  }
  return { rows, rowHeight, zones };
}

function round1(value: number): number {
  return Math.round(value * 10) / 10;
}

/** Schreiblineatur mit optionalem Schreiblernhaus und Text (Phase 2.7). */
export function LinedTextContent({
  item,
  context,
}: {
  item: LinedTextItem;
  context: RenderContext;
}) {
  const { setup, styles } = context.document;
  const fontSizePt = item.fontSize ?? styles.defaultFontSize;
  const geometry = lineatureGeometry(item, { fontSizePt });
  const { style } = textBoxStyle(item, context);
  const ink = resolveColor('#1a1a1a', setup);
  const thin = lineWeight(0.25, setup);
  const strong = lineWeight(0.4, setup);
  const houseWidth = Math.min(item.width * 0.12, geometry.rowHeight * 0.8);

  return (
    <div className="ab-field ab-lined">
      <svg
        viewBox={`0 0 ${item.width} ${item.height}`}
        width="100%"
        height="100%"
        preserveAspectRatio="none"
        aria-hidden="true"
      >
        {geometry.rows.map((row, index) => (
          <g key={index}>
            {item.gapFill ? (
              <rect
                x={0}
                y={row.ascender}
                width={item.width}
                height={row.xHeight - row.ascender}
                fill={resolveColor(item.gapFill, setup)}
              />
            ) : null}
            {item.rowFill || (item.highlightMainRow && !item.rowFill) ? (
              <rect
                x={0}
                y={row.xHeight}
                width={item.width}
                height={row.baseline - row.xHeight}
                fill={resolveColor(item.rowFill ?? '#fdf3d3', setup)}
              />
            ) : null}

            {/* Oberlinie: nur in den Klassen 1 und 2 */}
            {item.grade <= 2 ? (
              <line
                x1={0}
                y1={row.ascender}
                x2={item.width}
                y2={row.ascender}
                stroke={ink}
                strokeWidth={thin}
              />
            ) : null}
            {/* Mittellinie */}
            {item.grade <= 3 ? (
              <line
                x1={0}
                y1={row.xHeight}
                x2={item.width}
                y2={row.xHeight}
                stroke={ink}
                strokeWidth={thin}
                strokeDasharray={item.grade === 3 ? `${1.5} ${1.5}` : undefined}
              />
            ) : null}
            {/* Grundlinie – immer */}
            <line
              x1={0}
              y1={row.baseline}
              x2={item.width}
              y2={row.baseline}
              stroke={ink}
              strokeWidth={strong}
            />
            {/* Unterlinie */}
            {item.grade <= 2 ? (
              <line
                x1={0}
                y1={row.descender}
                x2={item.width}
                y2={row.descender}
                stroke={ink}
                strokeWidth={thin}
              />
            ) : null}

            {item.writingHouse ? (
              <WritingHouse
                row={row}
                width={houseWidth}
                fieldWidth={item.width}
                side={item.writingHouse}
                color={ink}
                weight={thin}
              />
            ) : null}
          </g>
        ))}
      </svg>

      {item.content.content.length > 0 ? (
        <div
          className="ab-lined-text"
          style={{
            ...style,
            padding: 0,
            lineHeight: `${geometry.rowHeight}mm`,
            // Die Schrift sitzt auf der Grundlinie der ersten Zeile.
            paddingTop: cssMm(0),
          }}
        >
          <RichText doc={item.content} context={context} />
        </div>
      ) : null}
    </div>
  );
}

/**
 * Schreiblernhaus: Dach über dem Oberband, Erdgeschoss im Mittelband, Keller im
 * Unterband (Klassen 1 und 2).
 */
function WritingHouse({
  row,
  width,
  fieldWidth,
  side,
  color,
  weight,
}: {
  row: LineatureRow;
  width: Mm;
  fieldWidth: Mm;
  side: 'left' | 'right' | 'both';
  color: string;
  weight: Mm;
}) {
  const positions =
    side === 'both' ? [0, fieldWidth - width] : side === 'left' ? [0] : [fieldWidth - width];
  return (
    <>
      {positions.map((x) => (
        <g key={x}>
          <path
            d={`M ${x} ${row.xHeight} L ${x + width / 2} ${row.ascender} L ${x + width} ${row.xHeight}`}
            fill="none"
            stroke={color}
            strokeWidth={weight}
          />
          <rect
            x={x}
            y={row.xHeight}
            width={width}
            height={row.baseline - row.xHeight}
            fill="none"
            stroke={color}
            strokeWidth={weight}
          />
          <rect
            x={x}
            y={row.baseline}
            width={width}
            height={row.descender - row.baseline}
            fill="none"
            stroke={color}
            strokeWidth={weight}
            strokeDasharray={`${1} ${1}`}
          />
        </g>
      ))}
    </>
  );
}
