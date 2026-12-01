import { describe, expect, it } from 'vitest';
import { placeCard } from './placeCard.js';

const B = { left: 0, top: 0, width: 1000, height: 700 };
const C = { width: 200, height: 240 };

describe('Lage der Karte am Feld', () => {
  it('rechts neben dem Feld, oben bündig', () => {
    expect(placeCard({ left: 100, top: 100, width: 200, height: 100 }, B, C)).toEqual({
      left: 312,
      top: 100,
      side: 'right',
    });
  });

  it('links, wenn rechts kein Platz ist', () => {
    expect(placeCard({ left: 700, top: 100, width: 200, height: 100 }, B, C)).toEqual({
      left: 488,
      top: 100,
      side: 'left',
    });
  });

  it('darunter, wenn das Feld fast die ganze Breite einnimmt', () => {
    expect(placeCard({ left: 50, top: 50, width: 900, height: 100 }, B, C)).toEqual({
      left: 50,
      top: 162,
      side: 'below',
    });
  });

  it('darüber, wenn unten kein Platz ist', () => {
    expect(placeCard({ left: 50, top: 400, width: 900, height: 250 }, B, C)).toEqual({
      left: 50,
      top: 148,
      side: 'above',
    });
  });

  it('innen unten rechts, wenn das Feld alles füllt', () => {
    expect(placeCard({ left: 0, top: 0, width: 1000, height: 700 }, B, C)).toEqual({
      left: 788,
      top: 448,
      side: 'inside',
    });
  });

  it('klemmt top in den sichtbaren Bereich', () => {
    expect(placeCard({ left: 100, top: 600, width: 200, height: 60 }, B, C).top).toBe(460);
  });

  it('klemmt left bei darunter in den sichtbaren Bereich', () => {
    expect(
      placeCard({ left: 900, top: 50, width: 100, height: 100 }, B, { width: 950, height: 100 })
        .left,
    ).toBe(50);
  });
});
