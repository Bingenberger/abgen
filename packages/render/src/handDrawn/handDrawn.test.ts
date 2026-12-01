import { describe, expect, it } from 'vitest';
import { mergeEdges, presetFor, seedFor, type Edge } from './geometry.js';
import { roughPaths } from './rough.js';

const edge = (x1: number, y1: number, x2: number, y2: number, width = 0.3): Edge => ({
  x1,
  y1,
  x2,
  y2,
  width,
  color: '#000',
});

/** Alle Zahlenpaare eines Pfades. */
function points(d: string): [number, number][] {
  const numbers = (d.match(/-?\d*\.?\d+(?:e-?\d+)?/gi) ?? []).map(Number);
  const pairs: [number, number][] = [];
  for (let i = 0; i + 1 < numbers.length; i += 2) pairs.push([numbers[i]!, numbers[i + 1]!]);
  return pairs;
}

describe('mergeEdges', () => {
  it('fasst identische Kanten zusammen', () => {
    expect(mergeEdges([edge(0, 0, 10, 0), edge(0, 0, 10, 0)])).toHaveLength(1);
  });

  it('verbindet aneinanderstoßende Kanten auf derselben Linie', () => {
    const merged = mergeEdges([edge(0, 0, 10, 0), edge(10, 0, 20, 0)]);
    expect(merged).toHaveLength(1);
    expect(merged[0]).toMatchObject({ x1: 0, y1: 0, x2: 20, y2: 0 });
  });

  it('fasst fast gleiche Linien zusammen, getrennte nicht', () => {
    expect(mergeEdges([edge(0, 0, 10, 0), edge(0, 0.1, 10, 0.1)])).toHaveLength(1);
    expect(mergeEdges([edge(0, 0, 10, 0), edge(0, 5, 10, 5)])).toHaveLength(2);
  });

  it('senkrechte Kanten und umgekehrte Richtung', () => {
    const merged = mergeEdges([edge(3, 10, 3, 0), edge(3, 5, 3, 15)]);
    expect(merged).toHaveLength(1);
    expect(merged[0]).toMatchObject({ x1: 3, y1: 0, x2: 3, y2: 15 });
  });

  it('Kanten von Nachbarzellen, um eine Strichbreite versetzt, werden eins', () => {
    // Zusammengelegte Tabellenrahmen: jede Zelle zeichnet ihre Hälfte nach innen versetzt.
    expect(mergeEdges([edge(0, 9.85, 10, 9.85), edge(0, 10.15, 10, 10.15)])).toHaveLength(1);
    // Ganzzahlige Pixel-Lagen: bis zu 1 px (0,26 mm) zusätzlicher Versatz.
    expect(
      mergeEdges([edge(59.76, 0, 59.76, 10, 0.26), edge(60.09, 0, 60.09, 10, 0.26)]),
    ).toHaveLength(1);
    // Beide Nachbarn gerundet: bis zu 2 px Versatz (Tabelle 3 Spalten, 113,4 px breit).
    expect(
      mergeEdges([edge(59.66, 0, 59.66, 10, 0.2646), edge(60.19, 0, 60.19, 10, 0.2646)]),
    ).toHaveLength(1);
    expect(mergeEdges([edge(0, 0, 10, 0), edge(0, 0.9, 10, 0.9)])).toHaveLength(2);
  });

  it('verschiedene Farben werden nie zusammengefasst', () => {
    const white = { ...edge(0, 10, 20, 10, 0.6), color: '#ffffff' };
    expect(mergeEdges([edge(0, 10, 20, 10), white])).toHaveLength(2);
  });

  it('die breitere Strichstärke gewinnt', () => {
    expect(mergeEdges([edge(0, 0, 10, 0, 0.25), edge(0, 0, 10, 0, 0.3)])[0]!.width).toBe(0.3);
  });

  it('schräge Kanten bleiben unverändert', () => {
    const slanted = [edge(0, 0, 10, 10), edge(0, 0, 10, 10)];
    expect(mergeEdges(slanted)).toHaveLength(2);
  });
});

describe('seedFor', () => {
  it('stabil und unterscheidbar', () => {
    expect(seedFor('a', 0)).toBe(seedFor('a', 0));
    expect(seedFor('a', 0)).not.toBe(seedFor('b', 0));
    expect(seedFor('a', 0)).not.toBe(seedFor('a', 1));
    expect(seedFor('a', 0)).toBeGreaterThan(0);
  });
});

describe('presetFor', () => {
  it('ab 60 Umrissen fein', () => {
    expect(presetFor(59)).toBe('normal');
    expect(presetFor(60)).toBe('fine');
  });
});

describe('roughPaths', () => {
  const line = (x2: number) => ({ kind: 'edge' as const, edge: edge(0, 0, x2, 0) });

  it('gleiche Eingabe → gleicher Pfad, anderer Startwert → anderer', () => {
    const a = roughPaths(line(30), 7, 'normal');
    expect(roughPaths(line(30), 7, 'normal')).toEqual(a);
    expect(roughPaths(line(30), 8, 'normal')).not.toEqual(a);
    expect(a[0]).toMatchObject({ width: 0.3, color: '#000' });
  });

  it('normal wackelt höchstens 0,6 mm, mit zwei Strichen', () => {
    for (let seed = 1; seed < 30; seed++) {
      const paths = roughPaths(line(30), seed, 'normal');
      const d = paths.map((p) => p.d).join(' ');
      expect((d.match(/M/g) ?? []).length).toBe(2);
      for (const [x, y] of points(d)) {
        expect(Math.abs(y)).toBeLessThanOrEqual(0.6);
        expect(x).toBeGreaterThanOrEqual(-0.6);
        expect(x).toBeLessThanOrEqual(30.6);
      }
    }
  });

  it('fein wackelt höchstens 0,3 mm, mit einem Strich', () => {
    for (let seed = 1; seed < 30; seed++) {
      const d = roughPaths(line(5), seed, 'fine')
        .map((p) => p.d)
        .join(' ');
      expect((d.match(/M/g) ?? []).length).toBe(1);
      for (const [, y] of points(d)) expect(Math.abs(y)).toBeLessThanOrEqual(0.3);
    }
  });

  it('Ellipse und Linienzug ergeben Pfade ohne Füllung', () => {
    const ellipse = roughPaths(
      { kind: 'ellipse', cx: 10, cy: 10, rx: 8, ry: 5, width: 0.3, color: '#111' },
      3,
      'normal',
    );
    expect(ellipse.length).toBeGreaterThan(0);
    const poly = roughPaths(
      {
        kind: 'poly',
        points: [
          [0, 0],
          [10, 0],
          [5, 8],
        ],
        closed: true,
        width: 0.3,
        color: '#111',
      },
      3,
      'normal',
    );
    expect(poly.length).toBeGreaterThan(0);
  });

  it('große Kreise wackeln höchstens 0,8 mm vom Radius', () => {
    for (const r of [5, 15, 30, 60]) {
      for (let seed = 1; seed < 15; seed++) {
        const d = roughPaths(
          { kind: 'ellipse', cx: 0, cy: 0, rx: r, ry: r, width: 0.3, color: '#111' },
          seed,
          'normal',
        )
          .map((p) => p.d)
          .join(' ');
        // Kontrollpunkte dürfen etwas weiter liegen: geprüft werden 90 % der Punkte.
        const sorted = points(d)
          .map(([x, y]) => Math.abs(Math.hypot(x, y) - r))
          .sort((a, b) => a - b);
        expect(sorted[Math.floor(sorted.length * 0.9)]!, `r=${r} seed=${seed}`).toBeLessThanOrEqual(
          0.8,
        );
      }
    }
  });
});
