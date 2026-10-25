import { describe, expect, it } from 'vitest';
import {
  countWords,
  findTexts,
  findWords,
  grundwortschatz,
  LIBRARY_TEXTS,
  textTopics,
} from './library.js';

describe('Textbibliothek (8.3)', () => {
  it('bringt Texte für alle vier Klassenstufen', () => {
    expect(LIBRARY_TEXTS.length).toBeGreaterThanOrEqual(12);
    for (const grade of [1, 2, 3, 4]) {
      expect(LIBRARY_TEXTS.some((entry) => entry.grade === grade)).toBe(true);
    }
  });

  it('filtert nach Wortanzahl', () => {
    const short = findTexts({ maxWords: 20 });
    expect(short.length).toBeGreaterThan(0);
    for (const entry of short) expect(countWords(entry.text)).toBeLessThanOrEqual(20);

    const long = findTexts({ minWords: 40 });
    for (const entry of long) expect(countWords(entry.text)).toBeGreaterThanOrEqual(40);
  });

  it('filtert nach Thema und Lesewort', () => {
    expect(textTopics()).toContain('Tiere');
    const animals = findTexts({ topic: 'Tiere' });
    expect(animals.length).toBeGreaterThan(0);
    for (const entry of animals) expect(entry.topic).toBe('Tiere');

    const withAmeise = findTexts({ contains: 'Ameise' });
    expect(withAmeise.map((entry) => entry.id)).toContain('die-ameise');
    expect(findTexts({ contains: 'Weltraumrakete' })).toHaveLength(0);
  });
});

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
