import { describe, expect, it } from 'vitest';
import { filterWords, parseUnits, type WordEntry, type WordListFilter } from './wordFilter.js';

const LIST: WordEntry[] = [
  'Biene',
  'Brief',
  'die',
  'Mama',
  'Lama',
  'Schule',
  'Mühle',
  'Fußball',
  'E-Mail',
  'malen',
  'Tisch',
].map((word) => ({ word }));

const run = (filter: WordListFilter, list = LIST) => filterWords(list, filter).map((e) => e.word);

describe('parseUnits', () => {
  it('trennt an Komma und Leerzeichen, klein, ohne Leere', () => {
    expect(parseUnits(' Sch, ie  E ')).toEqual(['sch', 'ie', 'e']);
    expect(parseUnits(undefined)).toEqual([]);
  });
});

describe('filterWords', () => {
  it('ohne Filter: alles, alphabetisch', () => {
    expect(run({})).toEqual([
      'Biene',
      'Brief',
      'die',
      'E-Mail',
      'Fußball',
      'Lama',
      'malen',
      'Mama',
      'Mühle',
      'Schule',
      'Tisch',
    ]);
  });

  it('enthält alle von', () => {
    expect(run({ containsAll: 'i, e' })).toEqual(['Biene', 'Brief', 'die', 'E-Mail']);
  });

  it('enthält eines von', () => {
    expect(run({ containsAny: 'sch ü' })).toEqual(['Mühle', 'Schule', 'Tisch']);
  });

  it('enthält nicht', () => {
    expect(run({ containsNone: 'e' })).not.toContain('Biene');
    expect(run({ containsNone: 'e' })).toContain('Mama');
  });

  it('nur aus diesen Buchstaben, mehrbuchstabige Einheiten, Umlaute nur wenn angegeben', () => {
    expect(run({ onlyLetters: 'm a l' })).toEqual(['Lama', 'Mama']);
    expect(run({ onlyLetters: 'm a l e n' })).toEqual(['Lama', 'malen', 'Mama']);
    expect(run({ onlyLetters: 'sch u l e' })).toEqual(['Schule']);
    expect(run({ onlyLetters: 'm ü h l e' })).toEqual(['Mühle']);
    expect(run({ onlyLetters: 'm u h l e' })).toEqual([]);
    expect(run({ onlyLetters: 'M Ü H L E' })).toEqual(['Mühle']);
  });

  it('nur aus: Bindestrich und Leerzeichen blockieren nicht', () => {
    expect(run({ onlyLetters: 'e m a i l' })).toContain('E-Mail');
    expect(run({ onlyLetters: 'e i s p l n' }, [{ word: 'Eis spielen' }])).toEqual(['Eis spielen']);
  });

  it('nur aus: kürzere Einheit, wenn die längere nicht weiterführt', () => {
    // „s c h“ einzeln und „sch“ zugleich
    expect(run({ onlyLetters: 'sch s t i' }, [{ word: 'Tisch' }, { word: 'Sitz' }])).toEqual([
      'Tisch',
    ]);
    expect(run({ onlyLetters: 'ei e i n s' }, [{ word: 'Eis' }, { word: 'nein' }])).toEqual([
      'Eis',
      'nein',
    ]);
  });

  it('Nomen an der Großschreibung', () => {
    expect(run({ nouns: 'only' })).not.toContain('die');
    expect(run({ nouns: 'only' })).not.toContain('malen');
    expect(run({ nouns: 'none' })).toEqual(['die', 'malen']);
  });

  it('Silben: aus der Liste, sonst aus dem Silbenmodul', () => {
    const two = run({ syllablesMin: 2, syllablesMax: 2 });
    expect(two).toContain('Biene');
    expect(two).not.toContain('Brief');
    expect(
      run({ syllablesMin: 3 }, [{ word: 'Tasche', syllables: 'Ta=sch=e' }, { word: 'Tasche2' }]),
    ).toEqual(['Tasche']);
  });

  it('Länge in Buchstaben', () => {
    expect(run({ lengthMax: 4 })).toEqual(['die', 'Lama', 'Mama']);
    expect(run({ lengthMin: 7 })).toEqual(['Fußball']);
  });

  it('Anfang und Ende', () => {
    expect(run({ startsWith: 'b' })).toEqual(['Biene', 'Brief']);
    expect(run({ endsWith: 'le' })).toEqual(['Mühle', 'Schule']);
  });

  it('kombiniert: alle Bedingungen zugleich', () => {
    expect(run({ containsAll: 'a', nouns: 'only', lengthMax: 4 })).toEqual(['Lama', 'Mama']);
  });

  it('Kennzeichen: alle angegebenen müssen vorkommen', () => {
    const tagged: WordEntry[] = [
      { word: 'Vater', tags: ['merk', 'k12'] },
      { word: 'Hund', tags: ['nachdenk', 'k12'] },
      { word: 'viel', tags: ['merk'] },
    ];
    expect(run({ tags: ['merk'] }, tagged)).toEqual(['Vater', 'viel']);
    expect(run({ tags: ['merk', 'k12'] }, tagged)).toEqual(['Vater']);
  });
});
