import type { Grade, Mm } from './common.js';
import type { LinedTextItem } from './items.js';

/**
 * Geometrie der Schreiblineatur (Phase 2.7). Liegt im Modell, weil auch die
 * Migration alter Dokumente sie braucht; `@abgen/render` zeichnet danach.
 */

const MM_PER_PT = 25.4 / 72;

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

export type LineatureShape = Pick<
  LinedTextItem,
  'grade' | 'ratio' | 'lineHeightPercent' | 'height'
>;

function zonesFor(ratio: LinedTextItem['ratio']): [number, number, number] {
  // „auto“ folgt den üblichen Schulheften: Mittelband halb so hoch wie die Zeile.
  return ratio === '1:1:1' ? [1, 1, 1] : [1, 2, 1];
}

function round1(value: number): number {
  return Math.round(value * 10) / 10;
}

/** Zeilen einer Lineatur; `lineHeightPercent` streckt die Grundhöhe der Klassenstufe. */
export function lineatureGeometry(item: LineatureShape): LineatureGeometry {
  const zones = zonesFor(item.ratio);
  const rowHeight = round1((GRADE_ROW_HEIGHT[item.grade] * item.lineHeightPercent) / 100);
  const total = zones[0] + zones[1] + zones[2];
  const rowCount = Math.max(1, Math.floor(item.height / rowHeight));
  const rows: LineatureRow[] = [];
  for (let index = 0; index < rowCount; index += 1) {
    const top = round1(index * rowHeight);
    rows.push({
      top,
      ascender: top,
      xHeight: round1(top + (rowHeight * zones[0]) / total),
      baseline: round1(top + (rowHeight * (zones[0] + zones[1])) / total),
      descender: round1(top + rowHeight),
      height: rowHeight,
    });
  }
  return { rows, rowHeight, zones };
}

/** Schriftgröße, bei der die Kleinbuchstaben das Mittelband füllen (x-Höhe ≈ 0,52 em). */
export function lineatureFontSizePt(geometry: LineatureGeometry): number {
  const total = geometry.zones[0] + geometry.zones[1] + geometry.zones[2];
  const band = (geometry.rowHeight * geometry.zones[1]) / total;
  return Math.round(band / 0.52 / MM_PER_PT);
}

/** Zeilenabstand in Prozent der Schriftgröße, damit eine Textzeile genau eine Schreibzeile hoch ist. */
export function lineHeightForRow(rowHeight: Mm, fontSizePt: number): number {
  const percent = (rowHeight / (fontSizePt * MM_PER_PT)) * 100;
  return Math.min(400, Math.max(80, Math.round(percent * 100) / 100));
}

/**
 * Geschätzter Abstand von der Oberkante eines Textfelds zu seiner ersten
 * Grundlinie: Innenabstand, halber Durchschuss und Oberlänge (0,8 em). Der
 * Browser misst genauer; die Schätzung dient Migration und Tests.
 */
export function estimatedBaselineOffset(
  fontSizePt: number,
  lineHeightPercent: number,
  paddingMm: Mm,
): Mm {
  const font = fontSizePt * MM_PER_PT;
  const line = (font * lineHeightPercent) / 100;
  return paddingMm + (line - font) / 2 + font * 0.8;
}
