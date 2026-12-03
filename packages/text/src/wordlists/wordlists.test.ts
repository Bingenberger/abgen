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

  it.each([
    // [id, Wörter, Kennzeichen-Zählungen] – Zahlen aus der jeweiligen Quelle bzw. ihrer Auswertung
    ['bw', 857, { k12: 414, k34: 451 }], // Schülerlisten 1/2 und 3/4; Quelle: „ca. 870“
    ['be', 696, { haeufig: 100, k12: 299, k34: 300 }], // Quelle: 100 + ca. 300 + ca. 300
    ['by', 573, { haeufig: 70 }], // je Wort ein Schwerpunkt, Paare wie „Baum – Bäume“
    ['he', 890, {}], // Quelle: „rund 850“, dazu Paarformen
    ['rp', 890, {}], // übernimmt die hessische Liste („Hessen“ → „Lehrerin“)
    ['sh', 805, { funktionswort: 109, k12: 352, k34: 347 }],
  ] as const)('Liste %s: %i Wörter', (id, words, tags) => {
    expect(builtInWordList(id)!.words).toHaveLength(words);
    for (const [tag, n] of Object.entries(tags)) expect(count(id, tag), tag).toBe(n);
  });

  it('Kennzeichen einer Liste kommen auch vor', () => {
    for (const info of builtInWordLists())
      for (const tag of info.tags)
        expect(
          builtInWordList(info.id)!.words.some((entry) => entry.tags?.includes(tag.id)),
          `${info.id}: ${tag.id}`,
        ).toBe(true);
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
