import { describe, expect, it } from 'vitest';
import type { ImageItem } from '@abgen/model';
import {
  applyEffects,
  bar,
  crop,
  editFromItem,
  flip,
  pixelate,
  render,
  resultSize,
  rotate,
  toggleEffect,
  thinStroke,
  canAddStep,
  MAX_EDIT_STEPS,
  type Pixels,
} from './edit.js';

/** Bild aus Grauwerten (eine Zeile je Array), deckend. */
function gray(rows: number[][]): Pixels {
  const height = rows.length;
  const width = rows[0]!.length;
  const data = new Uint8ClampedArray(width * height * 4);
  rows.flat().forEach((value, index) => {
    data.set([value, value, value, 255], index * 4);
  });
  return { width, height, data };
}

const values = (img: Pixels) =>
  Array.from({ length: img.height }, (_, y) =>
    Array.from({ length: img.width }, (_, x) => img.data[(y * img.width + x) * 4]!),
  );

describe('Bildbearbeitung: Pixel', () => {
  it('dreht rechts und links herum', () => {
    const img = gray([[10, 20]]);
    expect(values(rotate(img, 1))).toEqual([[10], [20]]);
    expect(values(rotate(img, -1))).toEqual([[20], [10]]);
  });

  it('spiegelt waagerecht', () => {
    expect(values(flip(gray([[1, 2, 3]])))).toEqual([[3, 2, 1]]);
  });

  it('schneidet relativ zu', () => {
    const img = gray([
      [1, 2, 3, 4],
      [5, 6, 7, 8],
    ]);
    expect(values(crop(img, { x: 0.5, y: 0.5, w: 0.5, h: 0.5 }))).toEqual([[7, 8]]);
  });

  it('legt einen dunklen Balken', () => {
    const out = bar(gray([[200, 200]]), { x: 0.5, y: 0, w: 0.5, h: 1 });
    expect(values(out)).toEqual([[200, 17]]);
  });

  it('verpixelt einen Block einheitlich', () => {
    const rows = Array.from({ length: 8 }, (_, y) =>
      Array.from({ length: 8 }, (_, x) => (x + y) * 10),
    );
    const out = pixelate(gray(rows), { r: 0.5, pts: [[0.25, 0.25]] });
    const first = values(out)[0]!;
    expect(new Set(first.slice(0, 4)).size).toBe(1);
  });

  it('macht mit „Arbeitsblatt“ helles Grau weiß und dunkles schwarz', () => {
    const out = applyEffects(gray([[220, 30]]), { scan: 50 });
    expect(values(out)).toEqual([[255, 0]]);
  });

  it('schließt Schwarzweiß aus, wenn „Arbeitsblatt“ an ist', () => {
    expect(toggleEffect({ gray: 100 }, 'scan')).toEqual({ scan: 50 });
    expect(toggleEffect({ scan: 50 }, 'scan')).toEqual({});
  });

  it('lässt beim Abspielen das Ausgangsbild unverändert', () => {
    const img = gray([[10, 20]]);
    const out = render(img, [{ type: 'rotate', dir: 1 }, { type: 'flip' }], { invert: 100 });
    expect(values(img)).toEqual([[10, 20]]);
    expect(out.width).toBe(1);
    expect(out.height).toBe(2);
  });

  it('berechnet die Ergebnisgröße', () => {
    expect(
      resultSize(400, 200, [
        { type: 'rotate', dir: 1 },
        { type: 'crop', x: 0, y: 0, w: 0.5, h: 0.5 },
      ]),
    ).toEqual({ width: 100, height: 200 });
  });
});

describe('Bildbearbeitung: Ausgangspunkt eines Feldes', () => {
  const item = {
    crop: { top: 0.1, right: 0.2, bottom: 0.3, left: 0.1 },
    flip: { horizontal: true, vertical: false },
  } as ImageItem;

  it('übernimmt Zuschnitt und Spiegeln eines älteren Feldes als erste Schritte', () => {
    const edit = editFromItem(item);
    expect(edit.steps).toHaveLength(2);
    const [cropStep, flipStep] = edit.steps;
    expect(cropStep).toMatchObject({ type: 'crop', x: 0.1, y: 0.1 });
    expect(cropStep?.type === 'crop' && cropStep.w).toBeCloseTo(0.7);
    expect(cropStep?.type === 'crop' && cropStep.h).toBeCloseTo(0.6);
    expect(flipStep).toEqual({ type: 'flip' });
    expect(edit.effects).toEqual({});
  });

  it('dreht senkrecht gespiegelt als zwei Drehungen plus Spiegeln', () => {
    const steps = editFromItem({
      crop: { top: 0, right: 0, bottom: 0, left: 0 },
      flip: { horizontal: false, vertical: true },
    } as ImageItem).steps;
    expect(steps).toEqual([
      { type: 'rotate', dir: 1 },
      { type: 'rotate', dir: 1 },
      { type: 'flip' },
    ]);
  });

  it('nimmt gemerkte Bearbeitung unverändert', () => {
    const edit = {
      sourceAssetId: 'a-1',
      steps: [{ type: 'flip' as const }],
      effects: { gray: 100 },
    };
    expect(editFromItem({ ...item, edit })).toEqual({ steps: edit.steps, effects: edit.effects });
  });
});

describe('Bildbearbeitung: Grenzen, die das Dokument speicherbar halten', () => {
  it('dünnt einen langen Pinselstrich aus und kappt ihn bei 4000 Punkten', () => {
    const dense = Array.from({ length: 20000 }, (_, i) => [i / 20000, 0.5] as [number, number]);
    const thin = thinStroke(dense, 0.0001);
    expect(thin.length).toBeLessThanOrEqual(4000);
    expect(thin[0]).toEqual(dense[0]);
    expect(thin.at(-1)).toEqual(dense.at(-1));
  });

  it('lässt nahe beieinander liegende Punkte weg', () => {
    const pts: [number, number][] = [
      [0.1, 0.1],
      [0.1001, 0.1],
      [0.2, 0.1],
    ];
    expect(thinStroke(pts, 0.04)).toEqual([
      [0.1, 0.1],
      [0.2, 0.1],
    ]);
  });

  it('erlaubt höchstens 200 Schritte', () => {
    const steps = Array.from({ length: MAX_EDIT_STEPS }, () => ({ type: 'flip' as const }));
    expect(canAddStep({ steps: steps.slice(1), effects: {} })).toBe(true);
    expect(canAddStep({ steps, effects: {} })).toBe(false);
    expect(MAX_EDIT_STEPS).toBe(200);
  });
});
