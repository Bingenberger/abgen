import { describe, expect, it } from 'vitest';
import { PICTOGRAM_SYMBOLS, pictogramItemSchema } from './items.js';

const OLD = [
  'cut',
  'glue',
  'paint',
  'read',
  'write',
  'listen',
  'speak',
  'partner',
  'group',
  'think',
  'check',
  'computer',
] as const;

const base = { id: 'p-1', x: 0, y: 0, width: 16, height: 20, rotation: 0, locked: false };

describe('Piktogramm-Symbole', () => {
  it('kennt 39 Symbole, darunter alle bisherigen', () => {
    expect(PICTOGRAM_SYMBOLS).toHaveLength(39);
    expect(new Set(PICTOGRAM_SYMBOLS).size).toBe(39);
    for (const old of OLD) expect(PICTOGRAM_SYMBOLS).toContain(old);
  });

  it('alte Schlüssel: Feld ohne Hintergrund ist gültig', () => {
    for (const symbol of OLD) {
      const result = pictogramItemSchema.safeParse({ ...base, type: 'pictogram', symbol });
      expect(result.success, symbol).toBe(true);
      expect(result.data?.background).toBeUndefined();
    }
  });

  it('Hintergrund nimmt Farbe oder Token, lehnt Unsinn ab', () => {
    const parse = (background: string) =>
      pictogramItemSchema.safeParse({ ...base, type: 'pictogram', symbol: 'ruler', background })
        .success;
    expect(parse('#1f5fbf')).toBe(true);
    expect(parse('accent')).toBe(true);
    expect(parse('blau')).toBe(false);
  });
});
