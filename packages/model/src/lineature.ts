import type { Grade, Mm } from './common.js';
import type { LinedTextItem } from './items.js';

/**
 * Geometrie der Schreiblineatur (Phase 2.7). Liegt im Modell, weil auch die
 * Migration alter Dokumente sie braucht; `@abgen/render` zeichnet danach.
 */

const MM_PER_PT = 25.4 / 72;

/**
 * Grundhöhe einer Schreibzeile je Klassenstufe in mm, wie bis Dezember 2026
 * (Ober-, Mittel- und Unterband zusammen). Gilt nur noch für die Migration;
 * die heutige Form steht in LINEATURE_STYLE.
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

/** Welche Linien eine Zeile hat: vier Linien, Mittelband-Kasten oder nur Grundlinie. */
export type LineatureLines = 'four' | 'band' | 'baseline';

export interface LineatureGeometry {
  rows: LineatureRow[];
  rowHeight: Mm;
  /** Anteile von Ober-, Mittel- und Unterband. */
  zones: [number, number, number];
  /** Abstand zwischen zwei Zeilen. */
  gap: Mm;
  /** Zeilenvorschub: Zeile plus Abstand. */
  pitch: Mm;
  /** Einzug rundum (Hintergrund). */
  inset: Mm;
  lines: LineatureLines;
  /** Höhe des Mittelbands – danach richtet sich die Schriftgröße. */
  band: Mm;
}

/**
 * Form je Klassenstufe: Zeilenhöhe, Abstand zur nächsten Zeile (Vorgabe) und
 * Linien. Klasse 3 nach der Vorlage der Lehrkraft (5-mm-Kasten, Zeile alle
 * 17 mm), Klasse 4 nur Grundlinie im Abstand 10 mm.
 */
export const LINEATURE_STYLE: Record<Grade, { rowHeight: Mm; gap: Mm; lines: LineatureLines }> = {
  1: { rowHeight: 12, gap: 6, lines: 'four' },
  2: { rowHeight: 10, gap: 5, lines: 'four' },
  3: { rowHeight: 5, gap: 12, lines: 'band' },
  4: { rowHeight: 3.5, gap: 6.5, lines: 'baseline' },
};

/** Einzug der Zeilen, wenn ein Hintergrund hinter dem Block liegt. */
export const LINEATURE_INSET: Mm = 3;

/**
 * Abstand zwischen den Zeilen. Fehlt er (ältere Blätter), bleiben Klasse 1/2
 * ohne Abstand wie bisher; Klasse 3/4 bekommen ihre Vorgabe, weil sich ihre
 * Form ohnehin geändert hat.
 */
export function rowGapOf(item: Pick<LinedTextItem, 'grade' | 'rowGap'>): Mm {
  if (typeof item.rowGap === 'number') return item.rowGap;
  return item.grade <= 2 ? 0 : LINEATURE_STYLE[item.grade].gap;
}

export type LineatureShape = Pick<
  LinedTextItem,
  'grade' | 'ratio' | 'lineHeightPercent' | 'height' | 'width' | 'rowGap' | 'backdrop'
>;

export type LegacyLineatureShape = Pick<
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

/** Zeilen einer Lineatur nach Klassenstufe, Abstand und Hintergrund. */
export function lineatureGeometry(item: LineatureShape): LineatureGeometry {
  const style = LINEATURE_STYLE[item.grade];
  const rowHeight = round1((style.rowHeight * item.lineHeightPercent) / 100);
  const gap = rowGapOf(item);
  const pitch = round1(rowHeight + gap);
  const inset = item.backdrop ? LINEATURE_INSET : 0;
  const zones: [number, number, number] = style.lines === 'four' ? zonesFor(item.ratio) : [0, 1, 0];
  const total = zones[0] + zones[1] + zones[2];
  const usable = item.height - 2 * inset;
  const rowCount = Math.max(1, Math.floor((usable + gap + 0.001) / pitch));
  const rows: LineatureRow[] = [];
  for (let index = 0; index < rowCount; index += 1) {
    const top = round1(inset + index * pitch);
    const xHeight = round1(top + (rowHeight * zones[0]) / total);
    const baseline = round1(top + (rowHeight * (zones[0] + zones[1])) / total);
    rows.push({
      top,
      ascender: top,
      xHeight,
      baseline,
      descender: round1(top + rowHeight),
      height: rowHeight,
    });
  }
  const band = round1((rowHeight * zones[1]) / total);
  return { rows, rowHeight, zones, gap, pitch, inset, lines: style.lines, band };
}

/**
 * Lineatur, wie sie bis Dezember 2026 gerechnet wurde (Zeilen ohne Abstand,
 * Grundhöhe nach GRADE_ROW_HEIGHT). Nur für die Migration alter Dokumente, damit
 * dort umgewandelter Text gleich bleibt.
 */
export function legacyLineatureGeometry(item: LegacyLineatureShape): LineatureGeometry {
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
  return {
    rows,
    rowHeight,
    zones,
    gap: 0,
    pitch: rowHeight,
    inset: 0,
    lines: 'four',
    band: (rowHeight * zones[1]) / total,
  };
}

/** Schriftgröße, bei der die Kleinbuchstaben das Mittelband füllen (x-Höhe ≈ 0,52 em). */
export function lineatureFontSizePt(geometry: LineatureGeometry): number {
  return Math.round(geometry.band / 0.52 / MM_PER_PT);
}

/** Zeilenabstand in Prozent der Schriftgröße, damit eine Textzeile genau eine Schreibzeile hoch ist. */
export function lineHeightForRow(rowHeight: Mm, fontSizePt: number): number {
  const percent = (rowHeight / (fontSizePt * MM_PER_PT)) * 100;
  // Bis 600 %: Mit großem Zeilenabstand ist der Vorschub ein Vielfaches der Schrift.
  return Math.min(600, Math.max(80, Math.round(percent * 100) / 100));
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
