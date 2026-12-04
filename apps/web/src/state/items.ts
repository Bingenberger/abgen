import {
  lineatureFontSizePt,
  lineatureGeometry,
  lineHeightForRow,
  type FontRef,
  type Item,
  type LinedTextItem,
  type Mm,
} from '@abgen/model';
import type { Rect } from '@abgen/render';
import { firstBaseline, ITEM_TYPE_LABEL } from '@abgen/render';

export { ITEM_TYPE_LABEL };

export function itemRect(item: Item): Rect {
  return { x: item.x, y: item.y, width: item.width, height: item.height };
}

export function assignRect(item: Item, rect: Rect): void {
  item.x = rect.x;
  item.y = rect.y;
  item.width = rect.width;
  item.height = rect.height;
}

/** Felder, die eine Schrift tragen – für das Eigenschaften-Panel. */
export function itemFont(item: Item): { font?: FontRef; fontSize?: number } | null {
  if ('font' in item || 'fontSize' in item) {
    const value = item as { font?: FontRef; fontSize?: number };
    return {
      ...(value.font ? { font: value.font } : {}),
      ...(value.fontSize ? { fontSize: value.fontSize } : {}),
    };
  }
  return null;
}

/** Felder mit Textgrundlinie (Text, Nummerierung, Lineatur – Phase 1.3). */
export function baselineOf(item: Item, defaultFontSize: number): Mm | undefined {
  if (item.type === 'linedText') {
    // Erste Schreiblinie der Lineatur.
    return item.y + (lineatureGeometry(item).rows[0]?.baseline ?? 0);
  }
  if (item.type !== 'text' && item.type !== 'numbering') {
    return undefined;
  }
  const size = 'fontSize' in item && item.fontSize ? item.fontSize : defaultFontSize;
  return firstBaseline(itemRect(item), size);
}

/**
 * Wurde der Text an diese Lineatur angepasst („An Lineatur einrasten“)? Dann hat er
 * ihre Schriftgröße und ihren Zeilenabstand und überlappt sie. Breite, Höhe und
 * Ebenenfolge spielen keine Rolle.
 */
function fittedTo(lined: LinedTextItem, item: Item): boolean {
  if (item.type !== 'text' || lined.rotation !== 0 || item.rotation !== 0) return false;
  const geometry = lineatureGeometry(lined);
  if (geometry.rows.length === 0 || geometry.pitch <= 0) return false;
  const fontSizePt = lineatureFontSizePt(geometry);
  const lineHeightPercent = lineHeightForRow(geometry.pitch, fontSizePt);
  if (item.fontSize === undefined || Math.abs(item.fontSize - fontSizePt) > 0.05) return false;
  if (
    item.lineHeightPercent === undefined ||
    Math.abs(item.lineHeightPercent - lineHeightPercent) > 0.05
  ) {
    return false;
  }
  // Beim Einrasten liegt die Oberkante des Felds oft über der Lineatur (großer
  // Zeilenabstand), deshalb genügt eine Überlappung in beiden Richtungen.
  const overlapsX = item.x < lined.x + lined.width && item.x + item.width > lined.x;
  const overlapsY = item.y < lined.y + lined.height && item.y + item.height > lined.y;
  return overlapsX && overlapsY;
}

/**
 * „Mitfahrer“: nicht gesperrte Textfelder, die zu einer bewegten Lineatur gehören und
 * nicht selbst bewegt werden – entweder an sie angepasst (siehe `fittedTo`) oder in der
 * Ebenenfolge darüber und ganz innerhalb ihres Rahmens (1 mm seitlich, 3 mm oben und
 * unten Spielraum).
 */
export function ridersOf(items: readonly Item[], movingIds: readonly string[]): string[] {
  const moving = new Set(movingIds);
  const riders: string[] = [];
  items.forEach((lined, at) => {
    if (lined.type !== 'linedText' || !moving.has(lined.id)) return;
    items.forEach((item, index) => {
      if (item.type !== 'text' || item.locked) return;
      if (moving.has(item.id) || riders.includes(item.id)) return;
      const inside =
        index > at &&
        item.x >= lined.x - 1 &&
        item.y >= lined.y - 3 &&
        item.x + item.width <= lined.x + lined.width + 1 &&
        item.y + item.height <= lined.y + lined.height + 3;
      if (inside || fittedTo(lined, item)) riders.push(item.id);
    });
  });
  return riders;
}
