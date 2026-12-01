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
      case 'ellipse':
        return generator.ellipse(outline.cx, outline.cy, outline.rx * 2, outline.ry * 2, options);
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
