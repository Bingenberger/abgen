import { describe, expect, it } from 'vitest';
import {
  estimatedBaselineOffset,
  GRADE_ROW_HEIGHT,
  lineHeightForRow,
  lineatureFontSizePt,
  lineatureGeometry,
} from './lineature.js';

describe('Lineatur-Geometrie', () => {
  it('teilt eine Zeile 1:1:1 in drei gleiche Bänder', () => {
    const geometry = lineatureGeometry({
      grade: 1,
      ratio: '1:1:1',
      lineHeightPercent: 100,
      height: 24,
    });
    expect(GRADE_ROW_HEIGHT[1]).toBe(12);
    expect(geometry.rows).toHaveLength(2);
    expect(geometry.rows[0]).toMatchObject({ top: 0, xHeight: 4, baseline: 8, descender: 12 });
  });

  it('wählt die Schrift so, dass die Kleinbuchstaben das Mittelband füllen', () => {
    const geometry = lineatureGeometry({
      grade: 1,
      ratio: '1:2:1',
      lineHeightPercent: 100,
      height: 12,
    });
    // Mittelband 6 mm, x-Höhe ≈ 0,52 em → rund 33 pt.
    expect(lineatureFontSizePt(geometry)).toBe(33);
  });

  it('hält den Zeilenabstand im erlaubten Bereich', () => {
    expect(lineHeightForRow(100, 8)).toBe(400);
    expect(lineHeightForRow(1, 40)).toBe(80);
  });

  it('schätzt die erste Grundlinie aus Innenabstand, Durchschuss und Oberlänge', () => {
    const font = (20 * 25.4) / 72;
    expect(estimatedBaselineOffset(20, 150, 1)).toBeCloseTo(
      1 + (font * 1.5 - font) / 2 + font * 0.8,
      6,
    );
  });
});
