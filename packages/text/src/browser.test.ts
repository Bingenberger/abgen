import { describe, expect, it } from 'vitest';
import { buildWordLists, findTexts, textFacets, type LibraryText } from './browser.js';

describe('Browser-Einstieg: Wortlisten und Texte aus mitgelieferten Daten', () => {
  it('baut die Wortlisten wie der Server', () => {
    const lists = buildWordLists(
      [
        {
          id: 'nrw',
          title: 'Grundwortschatz NRW',
          state: 'Nordrhein-Westfalen',
          tags: [
            { id: 'nomen', label: 'Nomen', group: 'Wortart' },
            { id: 'verb', label: 'Verb', group: 'Wortart' },
          ],
          words: [{ word: 'Hund', syllables: 'Hund', tags: ['nomen'] }],
        },
      ],
      '# Kommentar\nAp=fel\nAp=fel\nHa=se\n',
    );
    expect([...lists.keys()]).toEqual(['nrw', 'abgen']);
    expect(lists.get('nrw')).toMatchObject({ count: 1, tags: [{ id: 'nomen' }] });
    expect(lists.get('abgen')).toMatchObject({
      count: 2,
      words: [
        { word: 'Apfel', syllables: 'Ap=fel' },
        { word: 'Hase', syllables: 'Ha=se' },
      ],
    });
  });

  it('filtert Texte und zählt Facetten ohne Dateizugriff', () => {
    const text = (title: string, grade: 1 | 2): LibraryText =>
      ({
        id: title,
        title,
        topic: 'tiere',
        type: 'erzaehlung',
        grade,
        focus: [],
        variants: { kurz: `${title} ist da.` },
      }) as unknown as LibraryText;
    const texts = [text('Igel', 2), text('Hase', 1)];
    expect(findTexts({ grade: 2 }, texts).map((entry) => entry.title)).toEqual(['Igel']);
    expect(textFacets(texts).topics.find((facet) => facet.id === 'tiere')?.count).toBe(2);
  });
});
