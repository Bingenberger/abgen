import rough from 'roughjs';
import type { Options } from 'roughjs/bin/core';
import type { Outline, RoughPreset } from './geometry.js';

/** Ein fertiger krummer Strich (Koordinaten in mm). */
export interface RoughPath {
  d: string;
  width: number;
  color: string;
  dash?: string;
}

const PRESETS: Record<RoughPreset, Options> = {
  normal: { roughness: 1, bowing: 0.6, maxRandomnessOffset: 0.5 },
  fine: { roughness: 0.5, bowing: 0.3, maxRandomnessOffset: 0.25, disableMultiStroke: true },
};

/** Kreise und Ellipsen: höchstens so weit vom Radius (mm). */
const ELLIPSE_WOBBLE: Record<RoughPreset, number> = { normal: 0.35, fine: 0.2 };

/** Kleiner Zufallsgenerator mit festem Startwert (mulberry32). */
function random(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Stützpunkte einer handgezogenen Ellipse: leicht schwankender Radius und ein
 * kurzes Überlappen am Ende statt der nach innen laufenden Schlaufe von
 * rough.js (die bei großen Kreisen mehrere Millimeter beträgt).
 */
function ellipsePoints(
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  wobble: number,
  next: () => number,
): [number, number][] {
  const circumference = Math.PI * (rx + ry);
  const steps = Math.max(10, Math.ceil(circumference / 6));
  const start = next() * Math.PI * 2;
  const sweep = Math.PI * 2 * (1.04 + next() * 0.06);
  const points: [number, number][] = [];
  for (let i = 0; i <= steps; i++) {
    const angle = start + (sweep * i) / steps;
    const offset = (next() * 2 - 1) * wobble;
    points.push([cx + (rx + offset) * Math.cos(angle), cy + (ry + offset) * Math.sin(angle)]);
  }
  return points;
}

const generator = rough.generator();

/** Zeichnet einen Umriss krumm – ohne Füllung, mit festem Startwert. */
export function roughPaths(outline: Outline, seed: number, preset: RoughPreset): RoughPath[] {
  const options: Options = { ...PRESETS[preset], seed, fixedDecimalPlaceDigits: 3 };
  const stroke = outline.kind === 'edge' ? outline.edge : outline;
  const drawable = (() => {
    switch (outline.kind) {
      case 'edge': {
        const { x1, y1, x2, y2 } = outline.edge;
        return generator.line(x1, y1, x2, y2, options);
      }
      case 'ellipse': {
        const next = random(seed);
        const curve = { ...options, roughness: 0.2, bowing: 0 };
        const strokes = preset === 'fine' ? 1 : 2;
        const sets = Array.from({ length: strokes }, () =>
          generator.curve(
            ellipsePoints(
              outline.cx,
              outline.cy,
              outline.rx,
              outline.ry,
              ELLIPSE_WOBBLE[preset],
              next,
            ),
            { ...curve, disableMultiStroke: true },
          ),
        );
        return { ...sets[0]!, sets: sets.flatMap((drawable) => drawable.sets) };
      }
      case 'poly':
        return outline.closed
          ? generator.polygon(outline.points, options)
          : generator.linearPath(outline.points, options);
      case 'path':
        return generator.path(outline.d, options);
    }
  })();
  return generator.toPaths(drawable).map((path) => ({
    d: path.d,
    width: stroke.width,
    color: stroke.color,
    ...(stroke.dash ? { dash: stroke.dash } : {}),
  }));
}
