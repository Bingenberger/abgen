import type { ResizeHandle } from '@abgen/render';

/** Feldtypen, die an den Ecken ihr Seitenverhältnis von selbst halten. */
const KEEPS_ASPECT = new Set(['image']);

/**
 * Seitenverhältnis halten? Bilder an den Ecken: ja (Umschalt löst es, falls
 * man doch verzerren will). Sonst wie bisher: nur mit Umschalt.
 */
export function keepAspectWhileResizing(
  types: readonly string[],
  handle: ResizeHandle,
  shift: boolean,
): boolean {
  const corner = handle.length === 2;
  const imagesOnly = types.length > 0 && types.every((type) => KEEPS_ASPECT.has(type));
  return corner && imagesOnly ? !shift : shift;
}
