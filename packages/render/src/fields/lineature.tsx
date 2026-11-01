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
  const houseWidth = Math.min(item.width * 0.12, geometry.rowHeight * 0.8);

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
