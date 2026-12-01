import type { WorksheetDocument } from '@abgen/model';

/**
 * Haben sich Zahl oder Reihenfolge der Seiten geändert? Dann zeigen die
 * Miniaturen sofort den neuen Stand (sonst erst nach der Tipppause).
 */
export function pagesChangedShape(before: WorksheetDocument, after: WorksheetDocument): boolean {
  if (before.pages.length !== after.pages.length) return true;
  return before.pages.some((page, index) => page.id !== after.pages[index]?.id);
}
