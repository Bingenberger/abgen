import { useEffect, useRef, useState } from 'react';
import type { Grade, LinedTextItem, Mm } from '@abgen/model';
import { cssMm, mmToPt, ptToMm, pxToMm } from '../units.js';
import { lineWeight, resolveColor, type RenderContext } from '../context.js';
import { richTextToPlain } from '@abgen/model';
import { EffectedText, textBoxStyle } from './text.js';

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

/**
 * Schriftgröße, bei der die Kleinbuchstaben das Mittelband ausfüllen
 * (x-Höhe ≈ 0,52 em). So passt die Schrift ohne Zutun zur Lineatur.
 */
export function lineatureFontSizePt(geometry: LineatureGeometry): number {
  const total = geometry.zones[0] + geometry.zones[1] + geometry.zones[2];
  const band = (geometry.rowHeight * geometry.zones[1]) / total;
  return Math.round(mmToPt(band / 0.52));
}

/**
 * Verschiebt den Text so, dass seine erste Grundlinie auf der Grundlinie der
 * Lineatur sitzt. Gemessen wird mit einem unsichtbaren Zeichen, das auf der
 * Grundlinie steht – das ist genauer als eine Schätzung aus den Schriftmaßen
 * und funktioniert in Editor und Druck gleichermaßen.
 */
function useBaselineOffset(
  /** Feste Bezugsgröße: das Feld selbst, nicht der verschobene Textkasten. */
  ref: React.RefObject<HTMLDivElement | null>,
  targetMm: Mm,
  deps: unknown[],
): Mm {
  const [offset, setOffset] = useState(0);
  useEffect(() => {
    const element = ref.current;
    if (!element || typeof window === 'undefined') return;
    let active = true;
    const measure = () => {
      if (!active) return;
      const text = element.querySelector<HTMLElement>('.ab-lined-text');
      const paragraph = element.querySelector<HTMLElement>('.ab-paragraph, .ab-list li');
      if (!paragraph || !text) return;
      // Messzeichen in die erste Zeile setzen: Ein leeres Inline-Element auf der
      // Grundlinie verrät, wo diese liegt. Es wird sofort wieder entfernt.
      const probe = document.createElement('span');
      probe.className = 'ab-baseline-probe';
      paragraph.insertBefore(probe, paragraph.firstChild);
      const bounds = element.getBoundingClientRect();
      const scale = element.offsetWidth > 0 ? bounds.width / element.offsetWidth : 1;
      const actual = pxToMm((probe.getBoundingClientRect().top - bounds.top) / (scale || 1));
      probe.remove();
      // Die tatsächlich gezeichnete Verschiebung verwenden. Mehrere Messungen
      // vor einem React-Commit dürfen denselben Versatz nicht mehrfach addieren.
      const rendered = pxToMm(Number.parseFloat(window.getComputedStyle(text).marginTop) || 0);
      const next = Math.round((rendered + targetMm - actual) * 10) / 10;
      if (Number.isFinite(next))
        setOffset((current) => (Math.abs(next - current) < 0.1 ? current : next));
    };
    measure();
    // Nach dem Laden der Schrift ändern sich die Maße noch einmal.
    void document.fonts?.ready.then(measure).catch(() => undefined);
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    const text = element.querySelector('.ab-lined-text');
    if (text) observer.observe(text);
    return () => {
      active = false;
      observer.disconnect();
    };
  }, [ref, targetMm, ...deps]);

  return offset;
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
  const geometry = lineatureGeometry(item, { fontSizePt: item.fontSize ?? styles.defaultFontSize });
  // Ohne eigene Größe füllt die Schrift das Mittelband der Lineatur.
  const fontSizePt = item.fontSize ?? lineatureFontSizePt(geometry);
  const { style } = textBoxStyle(item, context);
  const root = useRef<HTMLDivElement | null>(null);
  const baselineOffset = useBaselineOffset(root, geometry.rows[0]?.baseline ?? 0, [
    item.content,
    item.grade,
    item.lineHeightPercent,
    item.ratio,
    fontSizePt,
  ]);
  const ink = resolveColor('#1a1a1a', setup);
  const thin = lineWeight(0.25, setup);
  const strong = lineWeight(0.4, setup);
  const houseWidth = Math.min(item.width * 0.12, geometry.rowHeight * 0.46);
  const fills = bandFills(item);

  return (
    <div className="ab-field ab-lined" ref={root}>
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

      {richTextToPlain(item.content).trim().length > 0 ? (
        <div
          className="ab-lined-text"
          style={{
            ...style,
            padding: 0,
            fontSize: `${fontSizePt}pt`,
            paddingInlineStart: cssMm(
              item.writingHouse === 'left' || item.writingHouse === 'both' ? houseWidth + 1.5 : 1.5,
            ),
            paddingInlineEnd: cssMm(
              item.writingHouse === 'right' || item.writingHouse === 'both'
                ? houseWidth + 1.5
                : 1.5,
            ),
            lineHeight: `${geometry.rowHeight}mm`,
            // Der Versatz kommt aus der Messung der ersten Grundlinie.
            marginTop: cssMm(baselineOffset),
          }}
        >
          <EffectedText
            doc={item.content}
            settings={{ effects: item.effects ?? [], itemId: item.id }}
            context={context}
          />
        </div>
      ) : null}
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
