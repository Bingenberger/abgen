// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { builtins } from './builtins.js';

describe('Eingebettete Daten der HTML-Fassung', () => {
  it('enthält alle Texte der Bibliothek mit Facetten', async () => {
    const { texts, facets } = await builtins.texts({});
    expect(texts).toHaveLength(180);
    expect(facets.topics.reduce((sum, facet) => sum + facet.count, 0)).toBe(180);
    expect((await builtins.texts({ grade: 1 })).texts.every((text) => text.grade === 1)).toBe(true);
  });

  it('enthält die Wortlisten der Länder und den abgen-Wortschatz', async () => {
    const lists = await builtins.wordLists.list();
    expect(lists.map((list) => list.id)).toContain('nrw');
    expect(lists.at(-1)?.id).toBe('abgen');
    expect((await builtins.wordLists.get('nrw')).words.length).toBeGreaterThan(100);
    await expect(builtins.wordLists.get('xx')).rejects.toThrow('Diese Wortliste gibt es nicht.');
  });

  it('bettet Schriften und Lizenzen als data-Adressen ein', () => {
    expect(builtins.fontUrl('andika', 'Andika-Regular.woff2')).toMatch(/^data:font\/woff2;base64,/);
    expect(builtins.fontUrl('andika', 'OFL.txt')).toMatch(/^data:text\/plain;charset=utf-8,/);
  });

  it('enthält die Wörterbücher für die Rechtschreibprüfung', async () => {
    const files = await builtins.dictionaryFiles('de-DE');
    expect(files?.aff.length).toBeGreaterThan(1000);
    expect(files?.dic.length).toBeGreaterThan(100_000);
  });
});
