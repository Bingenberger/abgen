import { describe, expect, it } from 'vitest';
import { exerciseInsert, exerciseOptions, exerciseWords } from './exercises.js';

const words = [
  { word: 'Biene', syllables: 'Bie=ne' },
  { word: 'Brief' },
  { word: 'Tasche', syllables: 'Ta=sche' },
];

describe('Übung aus der Auswahl', () => {
  it('bietet die vorhandenen Formate an', () => {
    expect(exerciseOptions().map((option) => option.label)).toEqual(
      expect.arrayContaining(['Wortsuche', 'Schüttelwörter', 'Kreuzworträtsel', 'Silbenrätsel']),
    );
  });

  it('Wortsuche: die Wörter als Wortliste, Gitter groß genug für das längste Wort', () => {
    expect(exerciseInsert('wordSearch', words, {})).toEqual([
      {
        type: 'wordSearch',
        options: { patch: { words: ['Biene', 'Brief', 'Tasche'], cols: 10, rows: 10 } },
      },
    ]);
    const long = exerciseInsert('wordSearch', [{ word: 'Schmetterling' }], {});
    expect(long[0]!.options.patch).toMatchObject({ cols: 13, rows: 13 });
  });

  it('Schüttelwörter: je Wort eine Wolke, höchstens acht', () => {
    const many = Array.from({ length: 10 }, (_, i) => ({ word: `Wort${i}` }));
    const out = exerciseInsert('scramble', many, {});
    expect(out).toHaveLength(8);
    expect(out[0]).toEqual({ type: 'letterCloud', options: { patch: { text: 'Wort0' } } });
  });

  it('Kreuzworträtsel: Einträge ohne Hinweis', () => {
    expect(exerciseInsert('crossword', words, {})).toEqual([
      {
        type: 'task',
        options: {
          taskKind: 'crossword',
          taskConfig: {
            entries: [
              { word: 'Biene', clue: '' },
              { word: 'Brief', clue: '' },
              { word: 'Tasche', clue: '' },
            ],
          },
        },
      },
    ]);
  });

  it('Lückenwörter: Filter „Enthält alle von“ gibt die Lücken vor, sonst Vokale', () => {
    expect(exerciseInsert('gapWords', words, { containsAll: 'ie' })).toEqual([
      {
        type: 'task',
        options: {
          taskKind: 'gapWords',
          taskConfig: { words: ['Biene', 'Brief', 'Tasche'], gaps: 'letters', letters: 'ie' },
        },
      },
    ]);
    const [plain] = exerciseInsert('gapWords', words, {});
    expect(plain!.options.taskConfig).toMatchObject({ gaps: 'vowels' });
  });

  it('ABC-Ordnen: die Wörter', () => {
    const [entry] = exerciseInsert('abcOrder', words, {});
    expect(entry!.options).toEqual({
      taskKind: 'abcOrder',
      taskConfig: { words: ['Biene', 'Brief', 'Tasche'] },
    });
  });

  it('Bildformate: nur Wörter mit Bild, Zuordnung Wort → Asset', () => {
    const [entry] = exerciseInsert('pictureWrite', words, {
      pictures: { Biene: 'a1', Tasche: 'a2' },
    });
    expect(entry!.options).toEqual({
      taskKind: 'pictureWrite',
      taskConfig: { words: ['Biene', 'Tasche'], pictures: { Biene: 'a1', Tasche: 'a2' } },
    });
    expect(
      exerciseOptions().find((option) => option.id === 'wordPictureMatch')!.needsPictures,
    ).toBe(true);
  });

  it('Silbenrätsel: Silben aus der Liste, sonst aus dem Silbenmodul', () => {
    const [entry] = exerciseInsert('syllablePuzzle', [...words, { word: 'Schule' }], {});
    const config = entry!.options.taskConfig as { words: string[] };
    expect(config.words).toEqual(['Bie=ne', 'Ta=sche', 'Schu=le']);
  });

  it('Silbenrätsel: ohne einsilbige Wörter, höchstens acht', () => {
    const [entry] = exerciseInsert('syllablePuzzle', [{ word: 'ab' }, ...words], {});
    expect((entry!.options.taskConfig as { words: string[] }).words).toEqual(['Bie=ne', 'Ta=sche']);
    const many = Array.from({ length: 30 }, (_, i) => ({ word: `Ta${i}`, syllables: `Ta=${i}` }));
    expect(exerciseWords('syllablePuzzle', many)).toHaveLength(8);
  });

  it('Bildformate holen höchstens zwölf Bilder', () => {
    const many = Array.from({ length: 100 }, (_, i) => ({ word: `W${i}` }));
    expect(exerciseWords('pictureWrite', many)).toHaveLength(12);
    expect(exerciseWords('wordSearch', many)).toHaveLength(100);
  });
});
