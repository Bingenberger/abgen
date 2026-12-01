import { describe, expect, it } from 'vitest';
import { keepAspectWhileResizing } from './resizeAspect.js';

describe('Seitenverhältnis beim Skalieren', () => {
  it('Bilder an den Ecken: hält das Verhältnis, Umschalt löst es', () => {
    expect(keepAspectWhileResizing(['image'], 'se', false)).toBe(true);
    expect(keepAspectWhileResizing(['image'], 'nw', true)).toBe(false);
  });

  it('Bilder an den Kanten: frei, Umschalt hält das Verhältnis', () => {
    expect(keepAspectWhileResizing(['image'], 'e', false)).toBe(false);
    expect(keepAspectWhileResizing(['image'], 's', true)).toBe(true);
  });

  it('andere Felder wie bisher: nur mit Umschalt', () => {
    expect(keepAspectWhileResizing(['shape'], 'se', false)).toBe(false);
    expect(keepAspectWhileResizing(['shape'], 'se', true)).toBe(true);
    expect(keepAspectWhileResizing(['image', 'text'], 'se', false)).toBe(false);
  });
});
