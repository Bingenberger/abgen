// @vitest-environment node
import 'fake-indexeddb/auto';
import { describe, expect, it } from 'vitest';
import { freshApi } from './testing.js';

describe('Persönliches Wörterbuch im Browser', () => {
  it('ist anfangs leer', async () => {
    const { api } = freshApi();
    expect(await api.dictionary()).toEqual({ syllables: {}, spelling: [], wordsearchTopics: {} });
  });

  it('speichert Teile und behält den Rest', async () => {
    const { api } = freshApi();
    await api.saveDictionary({ syllables: { Schokolade: 'Scho-ko-la-de' } });
    await api.saveDictionary({ spelling: ['Zebra', 'Apfel', 'Zebra'] });
    await api.saveDictionary({ wordsearchTopics: { Tiere: ['Hund'] } });
    expect(await api.dictionary()).toEqual({
      syllables: { Schokolade: 'Scho-ko-la-de' },
      spelling: ['Apfel', 'Zebra'],
      wordsearchTopics: { Tiere: ['Hund'] },
    });
  });
});

describe('Rechtschreibung über das Backend der HTML-Fassung', () => {
  it('lädt und speichert eigene Wörter', async () => {
    const { backend } = await import('./index.js');
    await backend.personalDictionary.save(['Zebra', 'Apfel']);
    expect(await backend.personalDictionary.load()).toEqual(['Apfel', 'Zebra']);
  });
});
