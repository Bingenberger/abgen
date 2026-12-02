import type { Item } from '@abgen/model';
import { SCALES_CONTENT } from '@abgen/render';
import { applyRects } from './actions.js';

const round1 = (value: number) => Math.round(value * 10) / 10;
const round2 = (value: number) => Math.round(value * 100) / 100;
const clampScale = (value: number) => Math.min(4, Math.max(0.25, round2(value)));

/**
 * Was am Inhalt eines Feldes mitwächst, wenn es an der Ecke um `factor`
 * vergrößert wird – ausgehend vom Zustand beim Greifen. Übungen: „Größe“ in %;
 * Tabelle und Karofeld: echte mm- und pt-Werte; alle anderen: nichts.
 */
export function scaleContentPatch(
  item: Item,
  factor: number,
  defaultFontSize: number,
): Partial<Item> {
  if (SCALES_CONTENT.has(item.type))
    return { contentScale: clampScale((item.contentScale ?? 1) * factor) };
  if (item.type === 'table')
    return {
      rows: item.rows.map((row) => round1(row * factor)),
      cols: item.cols.map((col) => round1(col * factor)),
      padding: round1(item.padding * factor),
      fontSize: round1((item.fontSize ?? defaultFontSize) * factor),
    } as Partial<Item>;
  if (item.type === 'grid')
    return {
      cellWidth: round1(item.cellWidth * factor),
      cellHeight: round1(item.cellHeight * factor),
      ...(typeof item.fontSize === 'number' ? { fontSize: round1(item.fontSize * factor) } : {}),
    } as Partial<Item>;
  return {};
}

/** „Größe“ in % aus den Eigenschaften: Inhalt und Rahmen ab der Ecke oben links. */
export function setContentScale(items: readonly Item[], percent: number): void {
  const target = clampScale(percent / 100);
  applyRects(
    items
      .filter((item) => SCALES_CONTENT.has(item.type))
      .map((item) => {
        const factor = target / (item.contentScale ?? 1);
        return {
          id: item.id,
          rect: {
            x: item.x,
            y: item.y,
            width: item.width * factor,
            height: item.height * factor,
          },
          patch: { contentScale: target } as Partial<Item>,
        };
      }),
    'Größe ändern',
  );
}
