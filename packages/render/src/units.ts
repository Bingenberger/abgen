/** Alle Längen des Dokumentmodells sind Millimeter (Anhang A.1). */
export const MM_PER_INCH = 25.4;

/** CSS-Referenz: 1 px = 1/96 Zoll. */
export const CSS_PX_PER_INCH = 96;

export function mmToPx(mm: number, zoom = 1, dpi: number = CSS_PX_PER_INCH): number {
  return (mm / MM_PER_INCH) * dpi * zoom;
}

export function pxToMm(px: number, zoom = 1, dpi: number = CSS_PX_PER_INCH): number {
  return (px / (dpi * zoom)) * MM_PER_INCH;
}

/** Punkt (pt) in Millimeter – für Schriftgrößen im Satzspiegel. */
export function ptToMm(pt: number): number {
  return (pt / 72) * MM_PER_INCH;
}

export function mmToPt(mm: number): number {
  return (mm / MM_PER_INCH) * 72;
}

/** Längenangabe als CSS-Wert in mm, auf 0,1 mm gerundet. */
export function cssMm(mm: number): string {
  return `${Math.round(mm * 10) / 10}mm`;
}
