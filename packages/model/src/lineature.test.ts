import { describe, expect, it } from 'vitest';
import {
  estimatedBaselineOffset,
  GRADE_ROW_HEIGHT,
  lineHeightForRow,
  lineatureFontSizePt,
  legacyLineatureGeometry,
  LINEATURE_INSET,
  LINEATURE_STYLE,
  lineatureGeometry,
  rowGapOf,
} from './lineature.js';

describe('Lineatur-Geometrie', () => {
  it('teilt eine Zeile 1:1:1 in drei gleiche Bänder', () => {
    const geometry = lineatureGeometry({
      grade: 1,
      ratio: '1:1:1',
      lineHeightPercent: 100,
      height: 24,
      width: 100,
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
      width: 100,
    });
    // Mittelband 6 mm, x-Höhe ≈ 0,52 em → rund 33 pt.
    expect(lineatureFontSizePt(geometry)).toBe(33);
  });

  it('hält den Zeilenabstand im erlaubten Bereich', () => {
    expect(lineHeightForRow(100, 8)).toBe(600);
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

describe('Lineatur je Klassenstufe', () => {
  const shape = (grade: 1 | 2 | 3 | 4, extra: Record<string, unknown> = {}) =>
    ({ grade, ratio: 'auto', lineHeightPercent: 100, height: 48, width: 170, ...extra }) as const;

  it('Vorgaben je Stufe: Zeilenhöhe und Abstand', () => {
    expect(LINEATURE_STYLE).toEqual({
      1: { rowHeight: 12, gap: 6, lines: 'four' },
      2: { rowHeight: 10, gap: 5, lines: 'four' },
      3: { rowHeight: 5, gap: 12, lines: 'band' },
      4: { rowHeight: 3.5, gap: 6.5, lines: 'baseline' },
    });
  });

  it('Klasse 1/2 ohne rowGap: Zeilen wie bisher', () => {
    for (const grade of [1, 2] as const) {
      const now = lineatureGeometry(shape(grade));
      const before = legacyLineatureGeometry(shape(grade));
      expect(now.gap).toBe(0);
      expect(now.inset).toBe(0);
      expect(now.rows).toEqual(before.rows);
    }
  });

  it('rowGap fehlt: Klasse 3/4 bekommen ihre Vorgabe', () => {
    expect(rowGapOf({ grade: 1 })).toBe(0);
    expect(rowGapOf({ grade: 2 })).toBe(0);
    expect(rowGapOf({ grade: 3 })).toBe(12);
    expect(rowGapOf({ grade: 4 })).toBe(6.5);
    expect(rowGapOf({ grade: 1, rowGap: 6 })).toBe(6);
  });

  it('Klasse 3: geschlossener 5-mm-Kasten, neue Zeile alle 17 mm', () => {
    const geometry = lineatureGeometry(shape(3, { height: 60 }));
    expect(geometry.lines).toBe('band');
    expect(geometry.pitch).toBe(17);
    expect(geometry.band).toBe(5);
    expect(geometry.rows.map((row) => row.baseline)).toEqual([5, 22, 39, 56]);
    expect(geometry.rows[0]).toMatchObject({ xHeight: 0, baseline: 5, descender: 5 });
  });

  it('Klasse 4: nur Grundlinie, Abstand 10 mm', () => {
    const geometry = lineatureGeometry(shape(4, { height: 40 }));
    expect(geometry.lines).toBe('baseline');
    expect(geometry.pitch).toBe(10);
    expect(geometry.rows.map((row) => row.baseline)).toEqual([3.5, 13.5, 23.5, 33.5]);
  });

  it('Abstand zählt zwischen den Zeilen, nicht nach der letzten', () => {
    // 3 Zeilen à 12 mm + 2 Abstände à 6 mm = 48 mm.
    expect(lineatureGeometry(shape(1, { rowGap: 6 })).rows).toHaveLength(3);
    expect(lineatureGeometry(shape(1, { rowGap: 6, height: 47.9 })).rows).toHaveLength(2);
  });

  it('Hintergrund: Zeilen rücken rundum 3 mm ein', () => {
    const geometry = lineatureGeometry(shape(1, { rowGap: 6, height: 54, backdrop: '#e8ecf4' }));
    expect(LINEATURE_INSET).toBe(3);
    expect(geometry.inset).toBe(3);
    expect(geometry.rows[0]!.top).toBe(3);
    expect(geometry.rows).toHaveLength(3);
  });

  it('mindestens eine Zeile, auch im flachen Feld', () => {
    expect(lineatureGeometry(shape(3, { height: 2 })).rows).toHaveLength(1);
  });

  it('Schriftgröße aus dem Mittelband: Klasse 3 nach 5 mm, Klasse 4 nach 3,5 mm', () => {
    expect(lineatureFontSizePt(lineatureGeometry(shape(3)))).toBe(
      Math.round(5 / 0.52 / (25.4 / 72)),
    );
    expect(lineatureFontSizePt(lineatureGeometry(shape(4)))).toBe(
      Math.round(3.5 / 0.52 / (25.4 / 72)),
    );
  });
});

describe('Textzeile so hoch wie der Zeilenvorschub', () => {
  it('auch bei großem Abstand (Klasse 2, 30 mm): nicht bei 400 % gekappt', () => {
    const geometry = lineatureGeometry({
      grade: 2,
      ratio: 'auto',
      lineHeightPercent: 100,
      height: 100,
      width: 100,
      rowGap: 30,
    });
    const font = lineatureFontSizePt(geometry);
    const percent = lineHeightForRow(geometry.pitch, font);
    expect(((font * 25.4) / 72) * (percent / 100)).toBeCloseTo(geometry.pitch, 1);
  });
});
