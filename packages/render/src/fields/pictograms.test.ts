import { describe, expect, it } from 'vitest';
import { PICTOGRAM_SYMBOLS } from '@abgen/model';
import { PICTOGRAM_PATHS } from './formats.js';
import { OWN_PATHS } from './pictograms.own.js';

describe('Piktogramm-Pfade', () => {
  it('jedes Symbol hat einen Pfad ohne Tabler-Hintergrundrechteck', () => {
    for (const symbol of PICTOGRAM_SYMBOLS) {
      expect(PICTOGRAM_PATHS[symbol], symbol).toMatch(/^M/);
      expect(PICTOGRAM_PATHS[symbol], symbol).not.toContain('M0 0h24v24H0z');
    }
  });

  it('eigene Zeichnungen: Sitzkreis, Aufkleben, Einkreisen, Buntstifte', () => {
    expect(Object.keys(OWN_PATHS).sort()).toEqual(['circleTime', 'encircle', 'glue', 'pencils']);
  });

  it('eigene Zeichnungen bleiben im Raster 0–24', () => {
    for (const [symbol, d] of Object.entries(OWN_PATHS)) {
      // Absolute Startpunkte (M x y) und absolute Linienbefehle müssen im Raster liegen.
      for (const match of d.matchAll(/[ML]\s*(-?[\d.]+)[\s,]+(-?[\d.]+)/g)) {
        const [x, y] = [Number(match[1]), Number(match[2])];
        expect(x, symbol).toBeGreaterThanOrEqual(0);
        expect(x, symbol).toBeLessThanOrEqual(24);
        expect(y, symbol).toBeGreaterThanOrEqual(0);
        expect(y, symbol).toBeLessThanOrEqual(24);
      }
    }
  });
});
