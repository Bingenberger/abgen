/**
 * Handgezeichneter Stil: reine Geometrie ohne DOM. Alle Maße in mm.
 */

/** Eine gerade Linie (Rahmenkante, SVG-Linie). */
export interface Edge {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  width: number;
  color: string;
  dash?: string;
  /** Reihenfolge des (letzten) Ursprungselements – bestimmt, wo gezeichnet wird. */
  order?: number;
}

interface Stroke {
  width: number;
  color: string;
  dash?: string;
}

/** Ein Umriss, der krumm gezeichnet wird. */
export type Outline =
  | { kind: 'edge'; edge: Edge }
  | ({ kind: 'ellipse'; cx: number; cy: number; rx: number; ry: number } & Stroke)
  | ({ kind: 'poly'; points: [number, number][]; closed: boolean } & Stroke)
  | ({ kind: 'path'; d: string } & Stroke);

export type RoughPreset = 'normal' | 'fine';

/** Ab so vielen Umrissen in einem Feld (dichte Raster) wird fein gezeichnet. */
const FINE_FROM = 60;

export function presetFor(outlineCount: number): RoughPreset {
  return outlineCount >= FINE_FROM ? 'fine' : 'normal';
}

/** Fester Startwert aus Schlüssel (Feld-ID) und Lage der Linie im Feld. */
export function seedFor(key: string, index: number): number {
  let hash = 0x811c9dc5;
  for (let i = 0; i < key.length; i++) {
    hash ^= key.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  const value = ((hash >>> 0) + index * 2654435761) % 0x7fffffff;
  return value === 0 ? 1 : value;
}

/**
 * Fasst waagrechte und senkrechte Kanten zusammen, die auf derselben Linie
 * liegen und sich überlappen oder berühren – aneinanderstoßende Kästchen
 * bekommen so nur eine krumme Linie statt zwei.
 */
/** Ein CSS-Pixel in mm: `offset*`-Lagen sind auf ganze Pixel gerundet (bei Nachbarn bis 2 px). */
const PIXEL = 25.4 / 96;

export function mergeEdges(edges: Edge[], tolerance = 0.2): Edge[] {
  const result: Edge[] = [];
  const horizontal: Edge[] = [];
  const vertical: Edge[] = [];
  for (const edge of edges) {
    if (Math.abs(edge.y1 - edge.y2) <= 1e-6) {
      horizontal.push(edge.x1 <= edge.x2 ? { ...edge } : { ...edge, x1: edge.x2, x2: edge.x1 });
    } else if (Math.abs(edge.x1 - edge.x2) <= 1e-6) {
      vertical.push(edge.y1 <= edge.y2 ? { ...edge } : { ...edge, y1: edge.y2, y2: edge.y1 });
    } else result.push(edge);
  }
  return [
    ...mergeAxis(horizontal, 'y1', 'x1', 'x2', tolerance),
    ...mergeAxis(vertical, 'x1', 'y1', 'y2', tolerance),
    ...result,
  ];
}

function mergeAxis(
  edges: Edge[],
  across: 'x1' | 'y1',
  start: 'x1' | 'y1',
  end: 'x2' | 'y2',
  tolerance: number,
): Edge[] {
  const sorted = [...edges].sort((a, b) => a[across] - b[across] || a[start] - b[start]);
  const merged: Edge[] = [];
  for (const edge of sorted) {
    const match = merged.find(
      (other) =>
        Math.abs(other[across] - edge[across]) <=
          Math.max(tolerance, (other.width + edge.width) / 2 + PIXEL * 1.5) &&
        edge[start] <= other[end] + tolerance + edge.width &&
        other[start] <= edge[end] + tolerance + edge.width &&
        (other.dash ?? '') === (edge.dash ?? '') &&
        other.color === edge.color,
    );
    if (!match) {
      merged.push({ ...edge });
      continue;
    }
    // Zusammengelegte Rahmen: die gemeinsame Linie liegt in der Mitte.
    if (match[across] !== edge[across]) match[across] = (match[across] + edge[across]) / 2;
    match[start] = Math.min(match[start], edge[start]);
    match[end] = Math.max(match[end], edge[end]);
    if (edge.width > match.width) match.width = edge.width;
    if (edge.order !== undefined) match.order = Math.max(match.order ?? 0, edge.order);
  }
  // Die Querlage (y bei waagrecht) auch am Ende gleich halten.
  const other = across === 'y1' ? 'y2' : 'x2';
  for (const edge of merged) edge[other] = edge[across];
  return merged;
}
