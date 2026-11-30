import { lineatureGeometry, type FontRef, type Item, type Mm } from '@abgen/model';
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
