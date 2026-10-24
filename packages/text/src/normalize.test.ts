import { describe, expect, it } from 'vitest';
import {
  isVowel,
  letters,
  lookupKey,
  lookupSyllables,
  syllablesFromOverride,
  words,
} from './normalize.js';

describe('Bausteine der Sprachwerkzeuge', () => {
  it('erkennt Vokale und Umlaute', () => {
    expect(isVowel('a')).toBe(true);
    expect(isVowel('Ö')).toBe(true);
    expect(isVowel('k')).toBe(false);
  });

  it('zerlegt Wörter in Buchstaben', () => {
    expect(letters('Mäuse')).toEqual(['M', 'ä', 'u', 's', 'e']);
  });

  it('bildet Vergleichsformen', () => {
    expect(lookupKey('A=mei=se')).toBe('ameise');
    expect(lookupKey('Straße')).toBe('straße');
  });

  it('liest Silben aus einer Wörterbuch-Angabe', () => {
    expect(syllablesFromOverride('Ameise', 'A=mei=se')).toEqual(['A', 'mei', 'se']);
    expect(syllablesFromOverride('Ameise', 'Blu=me')).toBeNull();
  });

  it('nutzt Dokument- vor persönlichen Angaben', () => {
    const doc = { Ameise: 'Amei=se' };
    const personal = { ameise: 'A=mei=se' };
    expect(lookupSyllables('Ameise', doc, personal)).toEqual(['Amei', 'se']);
    expect(lookupSyllables('Blume', {}, { Blume: 'Blu=me' })).toEqual(['Blu', 'me']);
    expect(lookupSyllables('Haus', {}, {})).toBeNull();
  });

  it('findet Wörter samt Position', () => {
    expect(words('Die Maus läuft.')).toEqual([
      { word: 'Die', from: 0, to: 3 },
      { word: 'Maus', from: 4, to: 8 },
      { word: 'läuft', from: 9, to: 14 },
    ]);
  });
});
