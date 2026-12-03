import { describe, expect, it } from 'vitest';
import type { Cell } from '@abgen/model';
import { createRng } from '../rng.js';
import {
  READ_COLOR_COLORS,
  READ_COLOR_WORDS,
  readColorGenerator,
  readColorSentence,
  type ReadColorConfig,
} from './readColor.js';

const generate = (patch: Partial<ReadColorConfig> = {}, seed = 'r') =>
  readColorGenerator.generate(
    { range: { min: 0, max: 0 }, taskType: 'color', ...patch } as ReadColorConfig,
    createRng(seed),
    { width: 170, height: 100 },
  );

const of = (cells: Cell[], pattern: RegExp) => cells.filter((cell) => pattern.test(cell.slot));

describe('Lesemalblatt', () => {
  it('Satz mit Akkusativ-Artikel', () => {
    expect(readColorSentence({ word: 'Ball', article: 'der' }, 'rot')).toBe(
      'Male den Ball rot an.',
    );
    expect(readColorSentence({ word: 'Sonne', article: 'die' }, 'gelb')).toBe(
      'Male die Sonne gelb an.',
    );
    expect(readColorSentence({ word: 'Auto', article: 'das' }, 'blau')).toBe(
      'Male das Auto blau an.',
    );
  });

  it('so viele Sätze wie gewählt, Bilder dazu plus Bilder ohne Satz', () => {
    const cells = generate({ sentences: 5, distractors: 2 });
    expect(of(cells, /^s\d+$/u)).toHaveLength(5);
    expect(of(cells, /^p\d+\.word$/u)).toHaveLength(7);
    const colors = of(cells, /^p\d+\.color$/u);
    expect(colors).toHaveLength(7);
    expect(colors.filter((cell) => cell.value === null)).toHaveLength(2);
    expect(colors.every((cell) => cell.role === 'solution')).toBe(true);
  });

  it('jeder Satz passt zu genau einem Bild in seiner Farbe; Wörter verschieden', () => {
    for (const seed of ['a', 'b', 'c', 'd']) {
      const cells = generate({ sentences: 6, distractors: 3 }, seed);
      const words = of(cells, /^p\d+\.word$/u).map((cell) => String(cell.value));
      expect(new Set(words).size).toBe(words.length);
      for (const sentence of of(cells, /^s\d+$/u).map((cell) => String(cell.value))) {
        const index = words.findIndex((word) => sentence.includes(` ${word} `));
        expect(index).toBeGreaterThanOrEqual(0);
        const color = cells.find((cell) => cell.slot === `p${index}.color`)!.value;
        expect(sentence).toContain(` ${String(color)} an.`);
      }
      // Bis sechs Sätze: lauter verschiedene Farben.
      const used = of(cells, /^p\d+\.color$/u)
        .map((cell) => cell.value)
        .filter(Boolean);
      expect(new Set(used).size).toBe(used.length);
    }
  });

  it('Wörter mit Artikel, Farben bekannt', () => {
    expect(READ_COLOR_WORDS.length).toBeGreaterThanOrEqual(20);
    for (const entry of READ_COLOR_WORDS) expect(['der', 'die', 'das']).toContain(entry.article);
    expect(READ_COLOR_COLORS).toEqual(['rot', 'blau', 'gelb', 'grün', 'braun', 'orange']);
  });

  it('begrenzt auf sinnvolle Mengen', () => {
    const cells = generate({ sentences: 50, distractors: 50 });
    expect(of(cells, /^s\d+$/u)).toHaveLength(8);
    expect(of(cells, /^p\d+\.word$/u)).toHaveLength(12);
  });
});
