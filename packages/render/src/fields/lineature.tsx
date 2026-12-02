import type { LinedTextItem, Mm } from '@abgen/model';
import { lineatureGeometry, type LineatureRow } from '@abgen/model';
import { lineWeight, resolveColor, type RenderContext } from '../context.js';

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
  const thin = lineWeight(0.25, setup);
  const strong = lineWeight(0.4, setup);
  const houseWidth = Math.min(item.width * 0.12, geometry.rowHeight * 0.46);
  const fills = bandFills(item);

  return (
    <div className="ab-field ab-lined" data-ab-straight="">
      <svg
        viewBox={`0 0 ${item.width} ${item.height}`}
        width="100%"
        height="100%"
        preserveAspectRatio="none"
        aria-hidden="true"
      >
        {geometry.rows.map((row, index) => (
          <g key={index}>
            {fills.sky ? (
              <rect
                x={0}
                y={row.ascender}
                width={item.width}
                height={row.xHeight - row.ascender}
                fill={resolveColor(fills.sky, setup)}
              />
            ) : null}
            {fills.floor ? (
              <rect
                x={0}
                y={row.xHeight}
                width={item.width}
                height={row.baseline - row.xHeight}
                fill={resolveColor(fills.floor, setup)}
              />
            ) : null}
            {fills.cellar ? (
              <rect
                x={0}
                y={row.baseline}
                width={item.width}
                height={row.descender - row.baseline}
                fill={resolveColor(fills.cellar, setup)}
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
}: {
  row: LineatureRow;
  width: Mm;
  fieldWidth: Mm;
  side: 'left' | 'right' | 'both';
  palette: HousePalette;
}) {
  const inset = Math.min(0.6, width * 0.1);
  const positions =
    side === 'both'
      ? [inset, fieldWidth - width - inset]
      : side === 'left'
        ? [inset]
        : [fieldWidth - width - inset];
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
