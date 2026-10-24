import { describe, expect, it } from 'vitest';
import { availableFonts, FONTS } from '@abgen/model';
import { cssFontStack, fontFaceCss, guidesFamily } from './fontFaces.js';

describe('fontFaceCss', () => {
  const css = fontFaceCss();

  it('enthält eine Regel für jede verfügbare Schriftdatei', () => {
    const expected = availableFonts().reduce((sum, { entry }) => sum + entry.files.length, 0);
    expect(css.match(/@font-face/g)).toHaveLength(expected);
  });

  it('verweist auf WOFF2 unter /fonts', () => {
    expect(css).toContain("src: url('/fonts/andika/Andika-Regular.woff2') format('woff2')");
  });

  it('lässt ausstehende Schriften weg', () => {
    expect(css).not.toContain(FONTS['gruschudru-basic'].cssFamily);
  });

  it('gibt variablen Schriften die volle Gewichtsspanne', () => {
    expect(css).toContain('font-weight: 100 900');
  });

  it('registriert Lineatur-Varianten als eigene Familie', () => {
    expect(guidesFamily('playwrite-de-va')).toBe('Playwrite DE VA Guides');
    expect(css).toContain("font-family: 'Playwrite DE VA Guides'");
  });

  it('baut einen CSS-Stapel mit Rückfallschrift', () => {
    expect(cssFontStack('abeezee')).toBe("'ABeeZee', 'Andika', sans-serif");
  });
});
