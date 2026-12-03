import type { LinedTextItem, Mm } from '@abgen/model';
import { lineatureGeometry, type LineatureRow } from '@abgen/model';
import { lineWeight, resolveColor, type RenderContext } from '../context.js';
import { swingParts } from './swing.js';

// Die Geometrie liegt seit Schemaversion 2 im Modell (die Migration braucht sie).
export {
  GRADE_ROW_HEIGHT,
  lineatureFontSizePt,
  lineatureGeometry,
  type LineatureGeometry,
  type LineatureRow,
} from '@abgen/model';

/** Schreiblineatur mit optionalem Schreiblernhaus (Phase 2.7) – nur Linien, kein Text. */
export function LinedTextContent({
  item,
  context,
}: {
  item: LinedTextItem;
  context: RenderContext;
}) {
  const { setup } = context.document;
  const geometry = lineatureGeometry(item);
  const ink = resolveColor('#1a1a1a', setup);
  const thin = lineWeight(geometry.lines === 'band' ? 0.2 : 0.25, setup);
  const strong = lineWeight(0.4, setup);
  const left = geometry.inset;
  const right = item.width - geometry.inset;
  const span = right - left;
  const houseWidth = Math.min(span * 0.12, geometry.rowHeight * 0.46);
  // Schreiblernhaus und Ober-/Unterband nur bei Klasse 1/2; Klasse 3 färbt nur ihren
  // Mittelband-Kasten, Klasse 4 hat keine Bänder.
  const four = geometry.lines === 'four';
  const allFills = bandFills(item);
  const fills = four
    ? allFills
    : geometry.lines === 'band' && (item.rowFill || item.highlightMainRow)
      ? { floor: item.rowFill ?? '#fdf3d3' }
      : {};
  const horizontal = (y: number, width: number, dash?: string) => (
    <line
      x1={left}
      y1={y}
      x2={right}
      y2={y}
      stroke={ink}
      strokeWidth={width}
      strokeDasharray={dash}
    />
  );
  const vertical = (x: number, from: number, to: number) => (
    <line x1={x} y1={from} x2={x} y2={to} stroke={ink} strokeWidth={thin} />
  );

  return (
    <div className="ab-field ab-lined" data-ab-straight="">
      <svg
        viewBox={`0 0 ${item.width} ${item.height}`}
        width="100%"
        height="100%"
        preserveAspectRatio="none"
        aria-hidden="true"
      >
        {item.backdrop ? (
          <rect
            className="ab-lined-backdrop"
            x={0}
            y={0}
            width={item.width}
            height={item.height}
            fill={resolveColor(item.backdrop, setup)}
          />
        ) : null}
        {geometry.rows.map((row, index) => (
          <g key={index}>
            {item.backdrop && geometry.lines !== 'baseline' ? (
              <rect
                className="ab-lined-paper"
                x={left}
                y={row.ascender}
                width={span}
                height={row.descender - row.ascender}
                fill="#ffffff"
              />
            ) : null}
            {fills.sky ? (
              <rect
                x={left}
                y={row.ascender}
                width={span}
                height={row.xHeight - row.ascender}
                fill={resolveColor(fills.sky, setup)}
              />
            ) : null}
            {fills.floor ? (
              <rect
                x={left}
                y={row.xHeight}
                width={span}
                height={row.baseline - row.xHeight}
                fill={resolveColor(fills.floor, setup)}
              />
            ) : null}
            {fills.cellar ? (
              <rect
                x={left}
                y={row.baseline}
                width={span}
                height={row.descender - row.baseline}
                fill={resolveColor(fills.cellar, setup)}
              />
            ) : null}

            {four ? (
              <>
                {/* Ober-, Mittel-, Grund- und Unterlinie, seitlich geschlossen */}
                {horizontal(row.ascender, thin)}
                {horizontal(row.xHeight, thin)}
                {horizontal(row.baseline, strong)}
                {horizontal(row.descender, thin)}
                {vertical(left, row.ascender, row.descender)}
                {vertical(right, row.ascender, row.descender)}
              </>
            ) : null}
            {geometry.lines === 'band' ? (
              <>
                {/* Klasse 3: geschlossener Mittelband-Kasten, Grundlinie kräftig */}
                <rect
                  className="ab-lined-band"
                  x={left}
                  y={row.xHeight}
                  width={span}
                  height={row.baseline - row.xHeight}
                  fill="none"
                  stroke={ink}
                  strokeWidth={thin}
                />
                {horizontal(row.baseline, strong)}
              </>
            ) : null}
            {geometry.lines === 'baseline' ? horizontal(row.baseline, strong) : null}

            {item.swing
              ? (() => {
                  // Neben einem Schreiblernhaus beginnt bzw. endet das Muster danach.
                  const house = four && item.writingHouse ? item.writingHouse : null;
                  const x0 = left + 2 + (house === 'left' || house === 'both' ? houseWidth + 1 : 0);
                  const x1 =
                    right - 2 - (house === 'right' || house === 'both' ? houseWidth + 1 : 0);
                  const { model, rest } = swingParts(item.swing, {
                    x0,
                    x1,
                    ascender: row.ascender,
                    xHeight: row.xHeight,
                    baseline: row.baseline,
                  });
                  return (
                    <>
                      <path
                        className="ab-swing-model"
                        d={model}
                        fill="none"
                        stroke={ink}
                        strokeWidth={0.45}
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                      {item.swingMode !== 'continue' && rest ? (
                        <path
                          className="ab-swing-trace"
                          d={rest}
                          fill="none"
                          stroke={resolveColor('#9a9a9a', setup)}
                          strokeWidth={0.4}
                          strokeDasharray="0.9 0.9"
                          strokeLinecap="round"
                        />
                      ) : null}
                    </>
                  );
                })()
              : null}
            {four && item.writingHouse ? (
              <WritingHouse
                row={row}
                width={houseWidth}
                fieldWidth={span}
                offset={left}
                side={item.writingHouse}
                palette={item.writingHouseStyle === 'mono' ? monoHouse(ink) : COLOR_HOUSE}
              />
            ) : null}
          </g>
        ))}
      </svg>
    </div>
  );
}

/** Farben der Bänder, wenn ein Zeilenhaus steht: Himmel, Haus, Keller. */
export const HOUSE_BANDS = { sky: '#dbeefc', floor: '#fff4c2', cellar: '#efe3d6' } as const;

/**
 * Hinterlegung der drei Bänder: eigene Farben gehen vor; mit buntem Zeilenhaus
 * sind die Bänder wie Himmel, Haus und Keller getönt, sonst nur auf Wunsch das Mittelband.
 */
export function bandFills(item: LinedTextItem): { sky?: string; floor?: string; cellar?: string } {
  const house = item.writingHouse && item.writingHouseStyle !== 'mono' ? HOUSE_BANDS : null;
  const sky = item.gapFill ?? house?.sky;
  const floor = item.rowFill ?? house?.floor ?? (item.highlightMainRow ? '#fdf3d3' : undefined);
  const cellar = house?.cellar;
  return {
    ...(sky ? { sky } : {}),
    ...(floor ? { floor } : {}),
    ...(cellar ? { cellar } : {}),
  };
}

interface HousePalette {
  roof: [string, string];
  body: [string, string];
  door: [string, string];
  window: [string, string];
  cellar: [string, string];
  /** Keller gestrichelt (schwarz-weiß), damit er sich vom Haus abhebt. */
  cellarDash?: string;
}

/** Farben als [Füllung, Linie]. */
const COLOR_HOUSE: HousePalette = {
  roof: ['#f07167', '#c44536'],
  body: ['#ffd43b', '#d9a400'],
  door: ['#a0522d', 'none'],
  window: ['#9ad0f5', '#4a90c2'],
  cellar: ['#b08968', '#7f5539'],
};

/** Schwarz-weiß: dieselbe Form als Umrisszeichnung in der Linienfarbe. */
function monoHouse(ink: string): HousePalette {
  return {
    roof: ['#ffffff', ink],
    body: ['#ffffff', ink],
    door: ['none', ink],
    window: ['none', ink],
    cellar: ['#ffffff', ink],
    cellarDash: '0.8 0.6',
  };
}

/**
 * Schreiblernhaus: rotes Dach im Oberband, gelbes Haus mit Tür und Fenster im
 * Mittelband, brauner Keller im Unterband – schmal und mit runden Ecken.
 */
function WritingHouse({
  row,
  width,
  fieldWidth,
  side,
  palette,
  offset = 0,
}: {
  row: LineatureRow;
  width: Mm;
  fieldWidth: Mm;
  /** Linker Rand der Zeilen (Einzug bei Hintergrund). */
  offset?: Mm;
  side: 'left' | 'right' | 'both';
  palette: HousePalette;
}) {
  const inset = Math.min(0.6, width * 0.1);
  const positions =
    side === 'both'
      ? [offset + inset, offset + fieldWidth - width - inset]
      : side === 'left'
        ? [offset + inset]
        : [offset + fieldWidth - width - inset];
  const body = row.baseline - row.xHeight;
  const cellar = row.descender - row.baseline;
  const radius = Math.min(1, width * 0.12);
  const stroke = Math.max(0.12, width * 0.035);
  const overhang = width * 0.04;
  const top = row.ascender + Math.min(0.35, (row.xHeight - row.ascender) * 0.1);
  const ridge = Math.min(0.6, width * 0.11);
  const doorWidth = width * 0.26;
  const doorX = width * 0.58;
  const doorTop = row.xHeight + body * 0.42;
  const window = width * 0.28;
  return (
    <>
      {positions.map((x) => (
        <g key={x} transform={`translate(${x} 0)`}>
          <rect
            x={0}
            y={row.baseline}
            width={width}
            height={cellar}
            rx={radius}
            fill={palette.cellar[0]}
            stroke={palette.cellar[1]}
            strokeDasharray={palette.cellarDash}
            strokeWidth={stroke}
          />
          <rect
            x={0}
            y={row.xHeight - stroke}
            width={width}
            height={body + stroke}
            rx={radius * 0.6}
            fill={palette.body[0]}
            stroke={palette.body[1]}
            strokeWidth={stroke}
          />
          <path
            d={`M ${doorX} ${row.baseline} L ${doorX} ${doorTop + doorWidth / 2} A ${doorWidth / 2} ${doorWidth / 2} 0 0 1 ${doorX + doorWidth} ${doorTop + doorWidth / 2} L ${doorX + doorWidth} ${row.baseline} Z`}
            fill={palette.door[0]}
            stroke={palette.door[1]}
            strokeWidth={stroke}
          />
          <rect
            x={width * 0.14}
            y={row.xHeight + body * 0.22}
            width={window}
            height={window}
            rx={width * 0.06}
            fill={palette.window[0]}
            stroke={palette.window[1]}
            strokeWidth={stroke * 0.75}
          />
          <path
            d={`M ${-overhang + 0.4} ${row.xHeight} Q ${-overhang} ${row.xHeight} ${-overhang + 0.25} ${row.xHeight - 0.35} L ${width / 2 - ridge} ${top + 0.45} Q ${width / 2} ${top - 0.1} ${width / 2 + ridge} ${top + 0.45} L ${width + overhang - 0.25} ${row.xHeight - 0.35} Q ${width + overhang} ${row.xHeight} ${width + overhang - 0.4} ${row.xHeight} Z`}
            fill={palette.roof[0]}
            stroke={palette.roof[1]}
            strokeWidth={stroke}
            strokeLinejoin="round"
          />
        </g>
      ))}
    </>
  );
}
