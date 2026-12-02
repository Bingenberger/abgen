import type { ResizeHandle } from '@abgen/render';

/**
 * Seitenverhältnis halten? An den Ecken immer – alle Felder wachsen dort
 * proportional (Umschalt löst es, falls man doch verzerren will). An den
 * Kanten frei, Umschalt hält das Verhältnis.
 */
export function keepAspectWhileResizing(
  _types: readonly string[],
  handle: ResizeHandle,
  shift: boolean,
): boolean {
  const corner = handle.length === 2;
  return corner ? !shift : shift;
}
