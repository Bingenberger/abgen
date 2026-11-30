import { describe, expect, it } from 'vitest';
import { imageItemSchema } from './items.js';

const image = {
  id: 'i1',
  type: 'image',
  x: 10,
  y: 20,
  width: 40,
  height: 40,
  rotation: 0,
  zIndex: 0,
  locked: false,
  assetId: 'a-2',
  crop: { top: 0, right: 0, bottom: 0, left: 0 },
  flip: { horizontal: false, vertical: false },
  whiteToTransparent: false,
  opacity: 1,
  style: 'color',
};

describe('Bildfeld: Bearbeitungsschritte', () => {
  it('nimmt ein Bildfeld ohne Bearbeitung an', () => {
    expect(imageItemSchema.safeParse(image).success).toBe(true);
  });

  it('merkt sich Ausgangsbild, Schritte und Effekte', () => {
    const result = imageItemSchema.safeParse({
      ...image,
      edit: {
        sourceAssetId: 'a-1',
        steps: [
          { type: 'rotate', dir: 1 },
          { type: 'flip' },
          { type: 'crop', x: 0.1, y: 0, w: 0.8, h: 1 },
          { type: 'bar', x: 0.2, y: 0.2, w: 0.1, h: 0.1 },
          { type: 'pixel', r: 0.05, pts: [[0.5, 0.5]] },
        ],
        effects: { scan: 50, bright: 30 },
      },
    });
    expect(result.success).toBe(true);
  });

  it('lehnt unbekannte Effekte ab', () => {
    const result = imageItemSchema.safeParse({
      ...image,
      edit: { sourceAssetId: 'a-1', steps: [], effects: { blau: 50 } },
    });
    expect(result.success).toBe(false);
  });
});
