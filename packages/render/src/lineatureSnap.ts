import type { Item, LinedTextItem, Mm } from '@abgen/model';
import type { Rect } from './geometry.js';
import { ptToMm } from './units.js';
import { lineatureFontSizePt, lineatureGeometry } from './fields/lineature.js';

/**
 * Textfelder auf einer Lineatur (Einrasten „An Lineatur“): Die Grundlinie der
 * ersten Zeile sitzt auf einer Schreiblinie, die Kleinbuchstaben füllen das
 * Mittelband und jede weitere Zeile rutscht in die nächste Schreibzeile.
 * Alle Maße in mm, Feldkoordinaten wie im Dokument.
 */

export interface LineatureTarget {
  id: string;
  rect: Rect;
  /** Grundlinien aller Schreibzeilen, in Feldkoordinaten der Seite. */
  baselines: Mm[];
  rowHeight: Mm;
  /** Schriftgröße, bei der die Kleinbuchstaben das Mittelband füllen. */
  fontSizePt: number;
}

/** Lineaturen der Seite, auf denen Text einrasten kann (nicht gedreht). */
export function lineatureTargets(
  items: readonly Item[],
  defaultFontSize: number,
  exclude: readonly string[] = [],
): LineatureTarget[] {
  return items
    .filter(
      (item): item is LinedTextItem =>
        item.type === 'linedText' && item.rotation === 0 && !exclude.includes(item.id),
    )
    .map((item) => {
      const geometry = lineatureGeometry(item, {
        fontSizePt: item.fontSize ?? defaultFontSize,
      });
      return {
        id: item.id,
        rect: { x: item.x, y: item.y, width: item.width, height: item.height },
        baselines: geometry.rows.map((row) => round2(item.y + row.baseline)),
        rowHeight: geometry.rowHeight,
        fontSizePt: item.fontSize ?? lineatureFontSizePt(geometry),
      };
    })
    .filter((target) => target.baselines.length > 0 && target.rowHeight > 0);
}

/** Zeilenabstand in Prozent der Schriftgröße, damit eine Textzeile genau eine Schreibzeile hoch ist. */
export function lineHeightForRow(rowHeight: Mm, fontSizePt: number): number {
  const percent = (rowHeight / ptToMm(fontSizePt)) * 100;
  return Math.min(400, Math.max(80, Math.round(percent * 100) / 100));
}

export interface LineatureFit {
  targetId: string;
  /** Neue Oberkante des Textfelds. */
  y: Mm;
  /** Schreiblinie, auf der die erste Zeile steht. */
  baseline: Mm;
  fontSizePt: number;
  lineHeightPercent: number;
}

export interface LineatureSnapInput {
  /** Lage des Textfelds, wie der Zeiger sie vorgibt. */
  rect: Rect;
  targets: readonly LineatureTarget[];
  /**
   * Abstand von der Oberkante des Textfelds zur ersten Grundlinie bei dieser
   * Schrift – im Browser gemessen, in Tests geschätzt.
   */
  baselineOffset(fontSizePt: number, lineHeightPercent: number): Mm;
}

/**
 * Nächste Schreibzeile unter dem Textfeld. Gilt nur, wenn das Feld die Lineatur
 * waagerecht überlappt und seine erste Grundlinie höchstens eine Zeilenhöhe von
 * einer Schreiblinie entfernt ist; sonst `null` (das Feld bleibt frei).
 */
export function snapTextToLineature(input: LineatureSnapInput): LineatureFit | null {
  const { rect } = input;
  let best: { fit: LineatureFit; distance: number } | null = null;
  for (const target of input.targets) {
    const overlaps =
      rect.x < target.rect.x + target.rect.width && rect.x + rect.width > target.rect.x;
    if (!overlaps) continue;
    const lineHeightPercent = lineHeightForRow(target.rowHeight, target.fontSizePt);
    const offset = input.baselineOffset(target.fontSizePt, lineHeightPercent);
    const baseline = rect.y + offset;
    const first = target.baselines[0]!;
    const index = Math.min(
      target.baselines.length - 1,
      Math.max(0, Math.round((baseline - first) / target.rowHeight)),
    );
    const line = target.baselines[index]!;
    const distance = Math.abs(baseline - line);
    if (distance > target.rowHeight) continue;
    if (best && best.distance <= distance) continue;
    best = {
      fit: {
        targetId: target.id,
        y: round2(line - offset),
        baseline: line,
        fontSizePt: target.fontSizePt,
        lineHeightPercent,
      },
      distance,
    };
  }
  return best?.fit ?? null;
}

function round2(value: number): number {
  return Math.round(value * 100) / 100;
}
