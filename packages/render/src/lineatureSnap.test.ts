import { describe, expect, it } from 'vitest';
import type { Item, LinedTextItem } from '@abgen/model';
import { lineHeightForRow, lineatureTargets, snapTextToLineature } from './lineatureSnap.js';
import { ptToMm } from './units.js';

function lined(overrides: Partial<LinedTextItem> = {}): LinedTextItem {
  return {
    id: 'lin',
    type: 'linedText',
    x: 20,
    y: 50,
    width: 150,
    height: 48,
    rotation: 0,
    locked: false,
    grade: 1,
    lineHeightPercent: 100,
    ratio: '1:2:1',
    highlightMainRow: false,
    ...overrides,
  };
}

/** Grundlinie in Tests: 80 % der Schriftgröße unter der Oberkante. */
const offset = (fontSizePt: number) => ptToMm(fontSizePt) * 0.8;

describe('Lineaturen als Einrastziel', () => {
  it('liefert die Schreiblinien in Seitenkoordinaten', () => {
    const [target] = lineatureTargets([lined()]);
    // Klasse 1: 12 mm je Zeile, Grundlinie bei 3/4 der Zeile (1:2:1).
    expect(target!.rowHeight).toBe(12);
    expect(target!.baselines).toEqual([59, 71, 83, 95]);
  });

  it('übergeht gedrehte Lineaturen und andere Felder', () => {
    const shape = { ...lined(), id: 'x', type: 'shape' } as unknown as Item;
    expect(lineatureTargets([lined({ rotation: 5 }), shape])).toEqual([]);
  });

  it('nimmt die Lineatur selbst aus, wenn sie bewegt wird', () => {
    expect(lineatureTargets([lined()], ['lin'])).toEqual([]);
  });
});

describe('Einrasten mit Abstand zwischen den Zeilen', () => {
  it('Klasse 3: Zeilenvorschub 17 mm, Schrift nach dem 5-mm-Band', () => {
    const [target] = lineatureTargets([lined({ grade: 3, height: 60 })]);
    expect(target!.rowHeight).toBe(17);
    expect(target!.baselines).toEqual([55, 72, 89, 106]);
    expect(target!.fontSizePt).toBe(Math.round(5 / 0.52 / (25.4 / 72)));
  });

  it('Klasse 3: rastet auf der zweiten Zeile ein, Textzeile so hoch wie der Vorschub', () => {
    const targets = lineatureTargets([lined({ grade: 3, height: 60 })]);
    const fontSizePt = targets[0]!.fontSizePt;
    const fit = snapTextToLineature({
      rect: { x: 30, y: 72 - offset(fontSizePt) + 1, width: 60, height: 20 },
      targets,
      baselineOffset: offset,
    });
    expect(fit!.baseline).toBe(72);
    expect(ptToMm(fit!.fontSizePt) * (fit!.lineHeightPercent / 100)).toBeCloseTo(17, 1);
  });

  it('Hintergrund: Einrastziel um 3 mm eingerückt', () => {
    const [target] = lineatureTargets([
      lined({ grade: 1, rowGap: 6, height: 54, backdrop: '#e8ecf4' }),
    ]);
    expect(target!.rect).toEqual({ x: 23, y: 53, width: 144, height: 48 });
    expect(target!.baselines).toEqual([62, 80, 98]);
  });
});

describe('Text auf der Lineatur', () => {
  const targets = lineatureTargets([lined()]);

  it('setzt die erste Grundlinie auf die nächste Schreiblinie', () => {
    const fit = snapTextToLineature({
      rect: { x: 30, y: 60, width: 60, height: 20 },
      targets,
      baselineOffset: offset,
    });
    expect(fit).not.toBeNull();
    expect(fit!.baseline).toBe(71);
    expect(fit!.y + offset(fit!.fontSizePt)).toBeCloseTo(71, 1);
  });

  it('passt die Schrift dem Mittelband an und eine Textzeile einer Schreibzeile', () => {
    const fit = snapTextToLineature({
      rect: { x: 30, y: 52, width: 60, height: 20 },
      targets,
      baselineOffset: offset,
    })!;
    expect(fit.fontSizePt).toBe(targets[0]!.fontSizePt);
    const lineMm = (ptToMm(fit.fontSizePt) * fit.lineHeightPercent) / 100;
    expect(lineMm).toBeCloseTo(12, 1);
  });

  it('bleibt frei neben oder weit über der Lineatur', () => {
    expect(
      snapTextToLineature({
        rect: { x: 175, y: 60, width: 20, height: 10 },
        targets,
        baselineOffset: offset,
      }),
    ).toBeNull();
    expect(
      snapTextToLineature({
        rect: { x: 30, y: 10, width: 60, height: 10 },
        targets,
        baselineOffset: offset,
      }),
    ).toBeNull();
  });

  it('wählt unter der letzten Zeile höchstens die letzte Schreiblinie', () => {
    const fit = snapTextToLineature({
      rect: { x: 30, y: 92, width: 60, height: 10 },
      targets,
      baselineOffset: offset,
    });
    expect(fit?.baseline).toBe(95);
  });
});

describe('Zeilenabstand', () => {
  it('bleibt im erlaubten Bereich', () => {
    expect(lineHeightForRow(100, 8)).toBe(600);
    expect(lineHeightForRow(1, 40)).toBe(80);
  });
});
