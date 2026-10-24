import type { Mm, PageSetup } from '@abgen/model';

export interface Rect {
  x: Mm;
  y: Mm;
  width: Mm;
  height: Mm;
}

export interface Size {
  width: Mm;
  height: Mm;
}

/** Blattgröße einschließlich Ausrichtung. */
export function sheetSize(setup: PageSetup): Size {
  const { width, height } = setup.size;
  return setup.orientation === 'landscape'
    ? { width: Math.max(width, height), height: Math.min(width, height) }
    : { width: Math.min(width, height), height: Math.max(width, height) };
}

/**
 * Inhaltsbereich innerhalb der Ränder. Feldkoordinaten sind relativ zu seiner
 * linken oberen Ecke (Anhang A.1, Grundsatz 2). Bei `duplex` werden die
 * seitlichen Ränder auf geraden Seiten gespiegelt (Seitenindex 0 = Seite 1).
 */
export function contentBox(setup: PageSetup, pageIndex = 0): Rect {
  const sheet = sheetSize(setup);
  const mirrored = setup.duplex && pageIndex % 2 === 1;
  const left = mirrored ? setup.margins.right : setup.margins.left;
  const right = mirrored ? setup.margins.left : setup.margins.right;
  return {
    x: left,
    y: setup.margins.top,
    width: sheet.width - left - right,
    height: sheet.height - setup.margins.top - setup.margins.bottom,
  };
}

/** Rechteck eines Feldes in Blattkoordinaten. */
export function itemRectOnSheet(item: Rect, setup: PageSetup, pageIndex = 0): Rect {
  const box = contentBox(setup, pageIndex);
  return { x: box.x + item.x, y: box.y + item.y, width: item.width, height: item.height };
}

export function rectCenter(rect: Rect): { x: Mm; y: Mm } {
  return { x: rect.x + rect.width / 2, y: rect.y + rect.height / 2 };
}

export function rectsOverlap(a: Rect, b: Rect): boolean {
  return a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;
}

/** Umschließendes Rechteck mehrerer Rechtecke. */
export function boundingBox(rects: readonly Rect[]): Rect | null {
  if (rects.length === 0) return null;
  const first = rects[0]!;
  let minX = first.x;
  let minY = first.y;
  let maxX = first.x + first.width;
  let maxY = first.y + first.height;
  for (const rect of rects.slice(1)) {
    minX = Math.min(minX, rect.x);
    minY = Math.min(minY, rect.y);
    maxX = Math.max(maxX, rect.x + rect.width);
    maxY = Math.max(maxY, rect.y + rect.height);
  }
  return { x: minX, y: minY, width: maxX - minX, height: maxY - minY };
}

/**
 * Zoomfaktor, mit dem das Blatt vollständig in die Ansicht passt
 * („Seite einpassen“, Phase 1.1).
 */
export function fitZoom(
  setup: PageSetup,
  viewportPx: { width: number; height: number },
  paddingPx = 32,
): number {
  const sheet = sheetSize(setup);
  const available = {
    width: Math.max(viewportPx.width - paddingPx * 2, 1),
    height: Math.max(viewportPx.height - paddingPx * 2, 1),
  };
  const pxPerMm = 96 / 25.4;
  return Math.min(
    available.width / (sheet.width * pxPerMm),
    available.height / (sheet.height * pxPerMm),
  );
}
