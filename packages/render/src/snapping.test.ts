import { describe, expect, it } from 'vitest';
import {
  DEFAULT_SNAP_SETTINGS,
  firstBaseline,
  normalizeAngle,
  snapMove,
  snapResize,
  snapRotation,
  thresholdMm,
  type SnapContext,
  type SnapSettings,
} from './snapping.js';

const content = { x: 15, y: 15, width: 180, height: 267 };

const settings = (overrides: Partial<SnapSettings> = {}): SnapSettings => ({
  ...DEFAULT_SNAP_SETTINGS,
  ...overrides,
});

const context = (overrides: Partial<SnapContext> = {}): SnapContext => ({
  others: [],
  content,
  settings: settings(),
  ...overrides,
});

describe('Einrastschwelle', () => {
  it('ist in Bildschirmpixeln angegeben und damit zoomunabhängig', () => {
    const atOne = thresholdMm(settings(), 'mouse', 1);
    const atTwo = thresholdMm(settings(), 'mouse', 2);
    expect(atOne).toBeCloseTo(6 / (96 / 25.4), 6);
    expect(atTwo).toBeCloseTo(atOne / 2, 6);
  });

  it('ist für Touch größer als für die Maus', () => {
    expect(thresholdMm(settings(), 'touch', 1)).toBeGreaterThan(
      thresholdMm(settings(), 'mouse', 1),
    );
  });
});

describe('Verschieben: Kanten und Mittelachsen', () => {
  const others = [{ id: 'a', rect: { x: 20, y: 20, width: 40, height: 30 } }];

  it('rastet auf die linke Kante eines anderen Feldes ein', () => {
    const result = snapMove({
      moving: { id: 'b', rect: { x: 20.8, y: 90, width: 20, height: 10 } },
      context: context({ others }),
    });
    expect(result.delta.x).toBeCloseTo(-0.8, 6);
    expect(result.lines[0]).toMatchObject({ axis: 'x', position: 20, kind: 'edge' });
  });

  it('rastet auf die Mittelachse ein', () => {
    const result = snapMove({
      moving: { id: 'b', rect: { x: 29.6, y: 90, width: 20, height: 10 } },
      context: context({ others }),
    });
    // Mitte des bewegten Feldes (39,6) auf Mitte von a (40)
    expect(result.delta.x).toBeCloseTo(0.4, 6);
    expect(result.lines[0]!.kind).toBe('center');
  });

  it('rastet nicht ein, wenn der Abstand zu groß ist', () => {
    const result = snapMove({
      moving: { id: 'b', rect: { x: 35, y: 90, width: 20, height: 10 } },
      context: context({ others }),
    });
    expect(result.delta).toEqual({ x: 0, y: 0 });
    expect(result.lines).toEqual([]);
  });

  it('beschränkt das Einrasten bei Achsensperre', () => {
    const result = snapMove({
      moving: { id: 'b', rect: { x: 20.8, y: 20.8, width: 20, height: 10 } },
      context: context({ others }),
      axisLock: 'y',
    });
    expect(result.delta.x).toBe(0);
    expect(result.delta.y).toBeCloseTo(-0.8, 6);
  });

  it('rastet gar nicht ein, wenn das Einrasten ausgesetzt ist (Alt)', () => {
    const result = snapMove({
      moving: { id: 'b', rect: { x: 20.2, y: 20.2, width: 20, height: 10 } },
      context: context({ others }),
      suspended: true,
    });
    expect(result).toEqual({ delta: { x: 0, y: 0 }, lines: [], spacing: [] });
  });
});

describe('Verschieben: gleiche Abstände', () => {
  it('schlägt den vorhandenen Abstand vor und nennt ihn in mm', () => {
    const others = [
      { id: 'a', rect: { x: 20, y: 20, width: 30, height: 20 } },
      { id: 'b', rect: { x: 60, y: 20, width: 30, height: 20 } },
    ];
    const result = snapMove({
      moving: { id: 'c', rect: { x: 99.5, y: 20, width: 30, height: 20 } },
      context: context({ others }),
    });
    // Lücke a→b ist 10 mm, also rastet c auf x = 100 ein.
    expect(result.delta.x).toBeCloseTo(0.5, 6);
    expect(result.spacing[0]).toMatchObject({ axis: 'x', gap: 10 });
  });
});

describe('Verschieben: Grundlinie', () => {
  it('rastet die Grundlinie der ersten Zeile ein', () => {
    const others = [{ id: 'a', rect: { x: 20, y: 20, width: 40, height: 12 }, baseline: 26 }];
    const result = snapMove({
      moving: { id: 'b', rect: { x: 100, y: 100, width: 40, height: 24 }, baseline: 26.8 },
      context: context({ others, settings: settings({ margins: false }) }),
    });
    expect(result.delta.y).toBeCloseTo(-0.8, 6);
    expect(result.lines[0]!.kind).toBe('baseline');
  });

  it('schätzt die Grundlinie aus der Schriftgröße', () => {
    // 16 pt ≈ 5,6 mm; Oberlänge ≈ 80 % davon
    expect(firstBaseline({ x: 0, y: 10, width: 50, height: 20 }, 16)).toBeCloseTo(14.5, 1);
  });
});

describe('Priorität der Einrastziele', () => {
  const others = [{ id: 'a', rect: { x: 20.6, y: 50, width: 30, height: 20 } }];

  it('zieht Objekte den Rändern vor', () => {
    // Linker Rand liegt bei 15, Kante von a bei 20,6; bewegtes Feld bei 20,4.
    const result = snapMove({
      moving: { id: 'b', rect: { x: 20.4, y: 90, width: 20, height: 10 } },
      context: context({ others }),
    });
    expect(result.lines[0]!.kind).toBe('edge');
    expect(result.delta.x).toBeCloseTo(0.2, 6);
  });

  it('zieht Ränder den Layoutlinien vor', () => {
    const result = snapMove({
      moving: { id: 'b', rect: { x: 15.3, y: 90, width: 20, height: 10 } },
      context: context({
        guides: [{ id: 'g1', axis: 'vertical', position: 15.5 }],
      }),
    });
    expect(result.lines[0]!.kind).toBe('margin');
    expect(result.delta.x).toBeCloseTo(-0.3, 6);
  });

  it('zieht Layoutlinien dem Raster vor', () => {
    const result = snapMove({
      moving: { id: 'b', rect: { x: 40.4, y: 90, width: 20, height: 10 } },
      context: context({
        settings: settings({ margins: false, grid: { enabled: true, step: 5 } }),
        guides: [{ id: 'g1', axis: 'vertical', position: 40.6 }],
      }),
    });
    expect(result.lines[0]!.kind).toBe('guide');
  });

  it('nutzt das Raster, wenn nichts anderes in der Nähe ist', () => {
    const result = snapMove({
      moving: { id: 'b', rect: { x: 40.4, y: 89.8, width: 20, height: 10 } },
      context: context({
        settings: settings({ margins: false, grid: { enabled: true, step: 5 } }),
      }),
    });
    expect(result.lines.map((line) => line.kind)).toEqual(['grid', 'grid']);
    expect(result.delta).toEqual({ x: -0.4, y: 0.2 });
  });

  it('rastet auf Aufgabenblöcke des Seitenrahmens ein', () => {
    const result = snapMove({
      moving: { id: 'b', rect: { x: 100, y: 120.3, width: 20, height: 10 } },
      context: context({ taskBlockLines: [120.5] }),
    });
    expect(result.lines[0]).toMatchObject({ kind: 'taskBlock', position: 120.5 });
  });
});

describe('Skalieren', () => {
  const others = [{ id: 'a', rect: { x: 20, y: 20, width: 40, height: 30 } }];

  it('rastet nur die Kante des Anfassers ein', () => {
    const result = snapResize({
      moving: { id: 'b', rect: { x: 100, y: 20.4, width: 30, height: 20 } },
      context: context({ others, settings: settings({ margins: false }) }),
      handle: 'n',
    });
    expect(result.delta.y).toBeCloseTo(-0.4, 6);
    expect(result.delta.x).toBe(0);
  });

  it('rastet auf gleiche Breite ein', () => {
    const result = snapResize({
      moving: { id: 'b', rect: { x: 100, y: 100, width: 39.5, height: 20 } },
      context: context({ others, settings: settings({ margins: false }) }),
      handle: 'e',
    });
    expect(result.delta.x).toBeCloseTo(0.5, 6);
    expect(result.lines[0]!.kind).toBe('size');
  });

  it('bietet keine Abstandsvorschläge beim Skalieren', () => {
    const result = snapResize({
      moving: { id: 'b', rect: { x: 100, y: 100, width: 30, height: 20 } },
      context: context({ others }),
      handle: 'se',
    });
    expect(result.spacing).toEqual([]);
  });
});

describe('Drehen', () => {
  it('rastet in 15°-Schritten ein', () => {
    expect(snapRotation(13)).toBe(15);
    expect(snapRotation(44)).toBe(45);
    expect(snapRotation(-10)).toBe(345);
  });

  it('dreht frei, wenn das Einrasten ausgesetzt ist', () => {
    expect(snapRotation(13, { suspended: true })).toBe(13);
  });

  it('hält Winkel in [0, 360)', () => {
    expect(normalizeAngle(-90)).toBe(270);
    expect(normalizeAngle(450)).toBe(90);
  });
});
