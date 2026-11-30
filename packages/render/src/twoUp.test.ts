import { describe, expect, it } from 'vitest';
import { createDocument } from '@abgen/model';
import { isA5, twoUpPageCss, twoUpSheet } from './styles.js';

const setup = (orientation: 'portrait' | 'landscape') => ({
  ...createDocument({ seed: 1, now: new Date(0) }).setup,
  size: { width: 148, height: 210 },
  orientation,
});

describe('Zwei A5-Seiten auf A4', () => {
  it('erkennt A5 unabhängig von der Ausrichtung, A4 nicht', () => {
    expect(isA5(setup('portrait'))).toBe(true);
    expect(isA5(setup('landscape'))).toBe(true);
    expect(isA5(createDocument().setup)).toBe(false);
  });

  it('legt hohe A5-Seiten nebeneinander auf A4 quer', () => {
    expect(twoUpSheet(setup('portrait'))).toEqual({ width: 297, height: 210, direction: 'row' });
    expect(twoUpPageCss(setup('portrait'))).toContain('size: 297mm 210mm');
  });

  it('legt quere A5-Seiten übereinander auf A4 hoch', () => {
    expect(twoUpSheet(setup('landscape'))).toEqual({
      width: 210,
      height: 297,
      direction: 'column',
    });
    expect(twoUpPageCss(setup('landscape'))).toContain('size: 210mm 297mm');
  });
});
