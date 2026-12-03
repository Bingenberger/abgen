/**
 * Schwungübungen (Dezember 2026): wiederkehrende Bewegungsmuster auf der
 * Schreiblineatur. Die Muster liegen im Mittelband; Schleifen reichen bis zur
 * Oberlinie.
 */

export const SWING_PATTERNS = ['garland', 'arcade', 'wave', 'zigzag', 'loop', 'castle'] as const;
export type SwingPattern = (typeof SWING_PATTERNS)[number];

export interface SwingBand {
  /** Anfang und Ende des Musters (mm). */
  x0: number;
  x1: number;
  ascender: number;
  xHeight: number;
  baseline: number;
}

/** So viele Wiederholungen sind schwarz vorgegeben. */
const MODEL_PERIODS = 2;

function r(value: number): number {
  return Math.round(value * 100) / 100;
}

function pt(x: number, y: number): string {
  return `${r(x)} ${r(y)}`;
}

/** Länge einer Wiederholung relativ zur Mittelbandhöhe. */
const PERIOD: Record<SwingPattern, number> = {
  garland: 1.3,
  arcade: 1.3,
  wave: 1.6,
  zigzag: 1,
  loop: 1.1,
  castle: 1.2,
};

/** Startpunkt und je Wiederholung ein Stück Pfad (ohne `M`). */
function pieces(pattern: SwingPattern, band: SwingBand): { start: string; parts: string[] } {
  const t = band.xHeight;
  const b = band.baseline;
  const h = b - t;
  const m = (t + b) / 2;
  const p = h * PERIOD[pattern];
  const count = Math.max(1, Math.floor((band.x1 - band.x0) / p));
  // Ein Bogen mit beiden Steuerpunkten bei y + 4/3·Abstand erreicht die Linie genau.
  const below = b + h / 3;
  const above = t - h / 3;
  const parts: string[] = [];
  let startY = b;
  for (let k = 0; k < count; k += 1) {
    const x = band.x0 + k * p;
    switch (pattern) {
      case 'garland':
        startY = t;
        parts.push(`C${pt(x, below)} ${pt(x + p, below)} ${pt(x + p, t)}`);
        break;
      case 'arcade':
        parts.push(`C${pt(x, above)} ${pt(x + p, above)} ${pt(x + p, b)}`);
        break;
      case 'wave': {
        startY = m;
        const up = m - (m - t) * (4 / 3);
        const down = m + (b - m) * (4 / 3);
        parts.push(
          `C${pt(x + p * 0.15, up)} ${pt(x + p * 0.35, up)} ${pt(x + p / 2, m)}` +
            `C${pt(x + p * 0.65, down)} ${pt(x + p * 0.85, down)} ${pt(x + p, m)}`,
        );
        break;
      }
      case 'zigzag':
        parts.push(`L${pt(x + p / 2, t)}L${pt(x + p, b)}`);
        break;
      case 'castle':
        parts.push(`L${pt(x, t)}L${pt(x + p / 2, t)}L${pt(x + p / 2, b)}L${pt(x + p, b)}`);
        break;
      case 'loop': {
        // Schleife: rechts hinauf bis zur Oberlinie, links herum, gekreuzt zurück.
        const top = band.ascender + 0.3;
        const mid = b - (b - top) * 0.4;
        parts.push(
          `C${pt(x + p * 0.75, mid)} ${pt(x + p * 0.8, top)} ${pt(x + p * 0.55, top)}` +
            `C${pt(x + p * 0.3, top)} ${pt(x + p * 0.35, mid)} ${pt(x + p, b)}`,
        );
        break;
      }
    }
  }
  return { start: pt(band.x0, startY), parts };
}

/** Endpunkt eines Pfadstücks (die letzten beiden Zahlen). */
function endOf(part: string): string {
  const values = part.match(/-?\d+(\.\d+)?/gu)!;
  return `${values.at(-2)} ${values.at(-1)}`;
}

/** Ganzes Muster als SVG-Pfad. */
export function swingPath(pattern: SwingPattern, band: SwingBand): string {
  const { start, parts } = pieces(pattern, band);
  return `M${start}${parts.join('')}`;
}

/** Vorlage (die ersten Wiederholungen) und der Rest zum Nachspuren. */
export function swingParts(
  pattern: SwingPattern,
  band: SwingBand,
): { model: string; rest: string } {
  const { start, parts } = pieces(pattern, band);
  const model = parts.slice(0, MODEL_PERIODS);
  const rest = parts.slice(MODEL_PERIODS);
  return {
    model: `M${start}${model.join('')}`,
    rest: rest.length ? `M${endOf(model.at(-1)!)}${rest.join('')}` : '',
  };
}
