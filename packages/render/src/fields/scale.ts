import type { Item } from '@abgen/model';

/** Feldtypen, deren Inhalt mit „Größe“ (contentScale) gleichmäßig wächst: alles aus „Üben“. */
export const SCALES_CONTENT: ReadonlySet<Item['type']> = new Set([
  'task',
  'wordSearch',
  'letterCloud',
  'solutionText',
  'solutionImage',
  'selfCheck',
]);

/** Wirksame Inhaltsgröße eines Feldes (1 = 100 %). */
export function contentScaleOf(item: Item): number {
  return SCALES_CONTENT.has(item.type) && typeof item.contentScale === 'number'
    ? item.contentScale
    : 1;
}
