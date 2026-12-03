import { describe, expect, it } from 'vitest';
import { findWords, grundwortschatz } from './library.js';

describe('Wörterbuch (8.3)', () => {
  it('kennt den Grundwortschatz', () => {
    expect(grundwortschatz().length).toBeGreaterThanOrEqual(2000);
    expect(grundwortschatz()).toContain('Ameise');
  });

  it('filtert nach Buchstaben', () => {
    const withA = findWords({ startsWith: 'Sch', limit: 20 });
    expect(withA.length).toBeGreaterThan(0);
    for (const word of withA) expect(word.toLowerCase().startsWith('sch')).toBe(true);

    const withEi = findWords({ contains: 'ei', limit: 20 });
    for (const word of withEi) expect(word.toLowerCase()).toContain('ei');

    const short = findWords({ maxLength: 4, limit: 50 });
    for (const word of short) expect(word.length).toBeLessThanOrEqual(4);
  });

  it('filtert nach Silbenzahl', () => {
    const twoSyllables = findWords({ syllables: 2, limit: 30 });
    expect(twoSyllables.length).toBeGreaterThan(0);
    expect(findWords({ syllables: 1, startsWith: 'Hund' })).toContain('Hund');
  });
});
