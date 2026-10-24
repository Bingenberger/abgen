import { describe, expect, it } from 'vitest';
import { createRng, seedFor } from './rng.js';

describe('createRng', () => {
  it('liefert bei gleichem Seed dieselbe Folge', () => {
    const a = createRng('doc', 1);
    const b = createRng('doc', 1);
    const first = [...Array(5)].map(() => a.next());
    const second = [...Array(5)].map(() => b.next());
    expect(first).toEqual(second);
    expect(first.every((value) => value >= 0 && value < 1)).toBe(true);
  });

  it('bleibt über Läufe hinweg stabil (Snapshot)', () => {
    const rng = createRng(48211, 'it-02', 0, 0);
    const values = [...Array(6)].map(() => rng.int(0, 20));
    expect(values).toMatchInlineSnapshot(`
      [
        3,
        13,
        19,
        12,
        20,
        19,
      ]
    `);
  });

  it('bleibt in den Grenzen von int()', () => {
    const rng = createRng('grenzen');
    for (let i = 0; i < 500; i += 1) {
      const value = rng.int(3, 7);
      expect(value).toBeGreaterThanOrEqual(3);
      expect(value).toBeLessThanOrEqual(7);
      expect(Number.isInteger(value)).toBe(true);
    }
  });

  it('mischt ohne Elemente zu verlieren', () => {
    const input = [1, 2, 3, 4, 5, 6, 7, 8];
    const shuffled = createRng('mix').shuffle(input);
    expect(shuffled).not.toEqual(input);
    expect([...shuffled].sort((x, y) => x - y)).toEqual(input);
  });

  it('wirft bei leerer Auswahl und falschen Grenzen', () => {
    expect(() => createRng('x').pick([])).toThrow(/leere Liste/);
    expect(() => createRng('x').int(5, 1)).toThrow(/größer oder gleich/);
  });
});

describe('seedFor (A.6)', () => {
  it('unterscheidet Felder, Reseeds und Varianten', () => {
    const base = { documentSeed: 48211, itemId: 'it-02', reseed: 0 };
    const value = () => seedFor(base).next();
    expect(value()).toBe(seedFor(base).next());
    expect(seedFor({ ...base, itemId: 'it-03' }).next()).not.toBe(value());
    expect(seedFor({ ...base, reseed: 1 }).next()).not.toBe(value());
    expect(seedFor({ ...base, variantIndex: 1 }).next()).not.toBe(value());
  });

  it('behandelt variantIndex 0 wie das gespeicherte Blatt', () => {
    const base = { documentSeed: 7, itemId: 'a', reseed: 0 };
    expect(seedFor({ ...base, variantIndex: 0 }).next()).toBe(seedFor(base).next());
  });
});
