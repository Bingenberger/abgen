import { describe, expect, it } from 'vitest';
import { createDocument, PAGE_SIZES } from '@abgen/model';
import { boundingBox, contentBox, fitZoom, itemRectOnSheet, sheetSize } from './geometry.js';
import { cssMm, mmToPx, ptToMm, pxToMm } from './units.js';

const setup = createDocument({ seed: 1, now: new Date(0) }).setup;

describe('Seitengeometrie', () => {
  it('liefert A4 im Hochformat', () => {
    expect(sheetSize(setup)).toEqual(PAGE_SIZES.A4);
  });

  it('dreht das Blatt im Querformat', () => {
    expect(sheetSize({ ...setup, orientation: 'landscape' })).toEqual({ width: 297, height: 210 });
  });

  it('zieht die Ränder ab', () => {
    expect(contentBox(setup)).toEqual({ x: 15, y: 15, width: 180, height: 267 });
  });

  it('spiegelt die Ränder bei Duplex auf geraden Seiten', () => {
    const duplex = {
      ...setup,
      duplex: true,
      margins: { top: 10, right: 10, bottom: 10, left: 25 },
    };
    expect(contentBox(duplex, 0).x).toBe(25);
    expect(contentBox(duplex, 1).x).toBe(10);
    expect(contentBox(duplex, 1).width).toBe(contentBox(duplex, 0).width);
  });

  it('rechnet Feldkoordinaten auf das Blatt um', () => {
    expect(itemRectOnSheet({ x: 0, y: 25, width: 60, height: 45 }, setup)).toEqual({
      x: 15,
      y: 40,
      width: 60,
      height: 45,
    });
  });

  it('bildet das umschließende Rechteck', () => {
    expect(
      boundingBox([
        { x: 10, y: 10, width: 10, height: 10 },
        { x: 30, y: 5, width: 10, height: 10 },
      ]),
    ).toEqual({ x: 10, y: 5, width: 30, height: 15 });
    expect(boundingBox([])).toBeNull();
  });

  it('passt die Seite in die Ansicht ein', () => {
    const zoom = fitZoom(setup, { width: 1000, height: 800 });
    const heightPx = mmToPx(297, zoom);
    expect(heightPx).toBeLessThanOrEqual(800 - 64 + 0.001);
    expect(zoom).toBeGreaterThan(0);
  });
});

describe('Einheiten', () => {
  it('rechnet mm und px bei 96 dpi um', () => {
    expect(mmToPx(25.4)).toBeCloseTo(96, 6);
    expect(pxToMm(96)).toBeCloseTo(25.4, 6);
    expect(mmToPx(10, 2)).toBeCloseTo(mmToPx(10) * 2, 6);
  });

  it('rechnet Punkt in mm um', () => {
    expect(ptToMm(72)).toBeCloseTo(25.4, 6);
  });

  it('schreibt CSS-Längen in mm', () => {
    expect(cssMm(12.345)).toBe('12.3mm');
  });
});
