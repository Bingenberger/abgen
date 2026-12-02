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

  it('alle Felder an den Ecken: Seitenverhältnis bleibt, Umschalt löst es', () => {
    for (const type of ['shape', 'text', 'task', 'table', 'grid', 'linedText'])
      expect(keepAspectWhileResizing([type], 'se', false), type).toBe(true);
    expect(keepAspectWhileResizing(['image', 'text'], 'nw', false)).toBe(true);
    expect(keepAspectWhileResizing(['task'], 'se', true)).toBe(false);
  });

  it('Kanten: frei, Umschalt hält das Verhältnis', () => {
    expect(keepAspectWhileResizing(['task'], 'e', false)).toBe(false);
    expect(keepAspectWhileResizing(['table'], 'n', true)).toBe(true);
  });
});
