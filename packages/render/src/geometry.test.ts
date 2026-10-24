import { describe, expect, it } from 'vitest';
import { createDocument, PAGE_SIZES } from '@abgen/model';
import {
  boundingBox,
  clampZoom,
  contentBox,
  fitZoom,
  hitTest,
  itemRectOnSheet,
  marqueeHits,
  nextZoomStep,
  normalizeRect,
  rotatedBounds,
  sheetSize,
  ZOOM_MAX,
  ZOOM_MIN,
} from './geometry.js';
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

describe('Treffer und Auswahlrechteck', () => {
  const rect = { x: 10, y: 10, width: 40, height: 20 };

  it('erkennt Treffer in einem ungedrehten Feld', () => {
    expect(hitTest({ x: 20, y: 15 }, rect)).toBe(true);
    expect(hitTest({ x: 5, y: 15 }, rect)).toBe(false);
  });

  it('erkennt Treffer in einem gedrehten Feld', () => {
    // 90° gedreht: das Feld ist nun 20 mm breit und 40 mm hoch um dieselbe Mitte.
    expect(hitTest({ x: 30, y: 5 }, rect, 90)).toBe(true);
    expect(hitTest({ x: 12, y: 15 }, rect, 90)).toBe(false);
  });

  it('berücksichtigt eine Toleranz für Touch', () => {
    expect(hitTest({ x: 8, y: 15 }, rect, 0, 3)).toBe(true);
  });

  it('liefert die Hülle eines gedrehten Feldes', () => {
    const bounds = rotatedBounds(rect, 90);
    expect(bounds.width).toBeCloseTo(20, 6);
    expect(bounds.height).toBeCloseTo(40, 6);
    expect(bounds.x).toBeCloseTo(20, 6);
    expect(bounds.y).toBeCloseTo(0, 6);
  });

  it('wählt überschnittene Felder mit dem Auswahlrechteck', () => {
    const items = [
      { id: 'a', rect: { x: 0, y: 0, width: 10, height: 10 } },
      { id: 'b', rect: { x: 50, y: 50, width: 10, height: 10 } },
    ];
    expect(marqueeHits({ x: 5, y: 5, width: 60, height: 60 }, items)).toEqual(['a', 'b']);
    expect(marqueeHits({ x: 5, y: 5, width: 60, height: 60 }, items, 'contain')).toEqual(['b']);
  });

  it('versteht ein in jede Richtung gezogenes Rechteck', () => {
    expect(normalizeRect({ x: 30, y: 30, width: -10, height: -20 })).toEqual({
      x: 20,
      y: 10,
      width: 10,
      height: 20,
    });
  });
});

describe('Zoomstufen', () => {
  it('bleibt in den Grenzen', () => {
    expect(clampZoom(100)).toBe(ZOOM_MAX);
    expect(clampZoom(0)).toBe(ZOOM_MIN);
  });

  it('springt zur nächsten Stufe', () => {
    expect(nextZoomStep(1, 1)).toBe(1.25);
    expect(nextZoomStep(1, -1)).toBe(0.75);
    expect(nextZoomStep(0.3, -1)).toBe(0.25);
    expect(nextZoomStep(ZOOM_MAX, 1)).toBe(ZOOM_MAX);
  });
});
