import { describe, expect, it } from 'vitest';
import { builtInWordList, builtInWordLists } from './index.js';

const count = (id: string, tag: string) =>
  builtInWordList(id)!.words.filter((entry) => entry.tags?.includes(tag)).length;

describe('eingebaute Wortlisten', () => {
  it('Grundwortschatz NRW: 533 Wörter, 111 Merkwörter, 422 Nachdenkwörter, 199 Nomen', () => {
    // Zahlen aus der amtlichen Excel-Datei (QUA-LiS), Zeile 5
    expect(builtInWordList('nrw')!.words).toHaveLength(533);
    expect(count('nrw', 'merk')).toBe(111);
    expect(count('nrw', 'nachdenk')).toBe(422);
    expect(count('nrw', 'nomen')).toBe(199);
    expect(count('nrw', 'bildwort')).toBe(80);
    expect(builtInWordList('nrw')!.source!.publisher).toContain('QUA-LiS');
  });

  it('jede Liste: keine doppelten Wörter, Anzahl stimmt, Quelle gesetzt (außer abgen)', () => {
    for (const info of builtInWordLists()) {
      const list = builtInWordList(info.id)!;
      const words = list.words.map((entry) => entry.word);
      expect(new Set(words).size, info.id).toBe(words.length);
      expect(info.count, info.id).toBe(words.length);
      if (info.id !== 'abgen') expect(info.source, info.id).toBeDefined();
      for (const entry of list.words)
        for (const tag of entry.tags ?? [])
          expect(
            list.tags.some((t) => t.id === tag),
            `${info.id}: ${tag}`,
          ).toBe(true);
    }
  });

  it('allgemeine Liste zuletzt, mit Silben aus dem Korpus', () => {
    expect(builtInWordLists().at(-1)!.id).toBe('abgen');
    const tasche = builtInWordList('abgen')!.words.find((entry) => entry.word === 'Abendbrot');
    expect(tasche?.syllables).toBe('A=bend=brot');
  });

  it('unbekannte Liste: undefined', () => {
    expect(builtInWordList('xx')).toBeUndefined();
  });
});
