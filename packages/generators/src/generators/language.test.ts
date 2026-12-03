import { describe, expect, it } from 'vitest';
import type { Cell } from '@abgen/model';
import { createRng } from '../rng.js';
import {
  SENTENCE_POOL,
  sentenceTokens,
  sentencePuzzleGenerator,
  syllableCarpetGenerator,
  type SentencePuzzleConfig,
  type SyllableCarpetConfig,
} from './language.js';

const carpet = (patch: Partial<SyllableCarpetConfig> = {}, width = 170, height = 60, seed = 's') =>
  syllableCarpetGenerator.generate(
    { range: { min: 0, max: 0 }, taskType: 'read', ...patch } as SyllableCarpetConfig,
    createRng(seed),
    { width, height },
  );
const grid = (cells: Cell[]) => {
  const [cols, rows] = String(cells.find((c) => c.slot === 'size')!.value)
    .split('x')
    .map(Number);
  return Array.from({ length: rows! }, (_, r) =>
    Array.from(
      { length: cols! },
      (_, c) => cells.find((cell) => cell.slot === `c${r}_${c}`)?.value,
    ),
  );
};

describe('Silbenteppich', () => {
  it('geordnet: je Konsonant eine Zeile mit allen Vokalen', () => {
    expect(grid(carpet({ consonants: 'M l', layout: 'ordered' }))).toEqual([
      ['Ma', 'Me', 'Mi', 'Mo', 'Mu'],
      ['La', 'Le', 'Li', 'Lo', 'Lu'],
    ]);
  });

  it('klein geschrieben und mit Zwielauten', () => {
    const rows = grid(
      carpet({ consonants: 'Sch', layout: 'ordered', capital: false, vowels: 'extended' }),
    );
    expect(rows).toEqual([['scha', 'sche', 'schi', 'scho', 'schu', 'schau', 'schei', 'scheu']]);
  });

  it('gemischt: Feld voller Silben aus der Auswahl, Nachbarn verschieden', () => {
    const rows = grid(carpet({ consonants: 'M L', layout: 'mixed' }, 170, 60));
    // 20 mm × 12 mm je Kästchen
    expect(rows).toHaveLength(5);
    expect(rows[0]).toHaveLength(8);
    const allowed = new Set(['Ma', 'Me', 'Mi', 'Mo', 'Mu', 'La', 'Le', 'Li', 'Lo', 'Lu']);
    for (const row of rows) {
      row.forEach((syllable, c) => {
        expect(allowed.has(String(syllable))).toBe(true);
        if (c > 0) expect(syllable).not.toBe(row[c - 1]);
      });
    }
  });

  it('ohne Konsonanten: Vorgabe M und L, Warnung nur bei Unsinn', () => {
    expect(grid(carpet({ layout: 'ordered' }))[0]![0]).toBe('Ma');
    expect(
      syllableCarpetGenerator.validate({
        range: { min: 0, max: 0 },
        taskType: 'read',
        consonants: '1 2',
      } as SyllableCarpetConfig).length,
    ).toBeGreaterThan(0);
  });
});

const puzzle = (patch: Partial<SentencePuzzleConfig> = {}, height = 66, seed = 'p') =>
  sentencePuzzleGenerator.generate(
    { range: { min: 0, max: 0 }, taskType: 'order', ...patch } as SentencePuzzleConfig,
    createRng(seed),
    { width: 170, height },
  );

describe('Satzpuzzle', () => {
  it('trennt Satzzeichen ab', () => {
    expect(sentenceTokens('Der Hund spielt im Garten.')).toEqual([
      'Der',
      'Hund',
      'spielt',
      'im',
      'Garten',
      '.',
    ]);
    expect(sentenceTokens('Kommst du mit?')).toEqual(['Kommst', 'du', 'mit', '?']);
  });

  it('eigene Sätze: Wörter gemischt, Lösung ist der Satz', () => {
    const cells = puzzle({ texts: ['Tim liest ein Buch.'] });
    const words = cells.filter((c) => /^s0\.w\d+$/u.test(c.slot)).map((c) => String(c.value));
    expect([...words].sort()).toEqual(['.', 'Buch', 'Tim', 'ein', 'liest'].sort());
    expect(words.join(' ')).not.toBe('Tim liest ein Buch .');
    const solution = cells.find((c) => c.slot === 's0.solution')!;
    expect(solution).toMatchObject({ value: 'Tim liest ein Buch.', role: 'solution' });
    expect(cells.some((c) => c.slot.startsWith('s1.'))).toBe(false);
  });

  it('ohne eigene Sätze: so viele verschiedene Sätze aus der Sammlung, wie passen', () => {
    // 22 mm je Satz → 3 Sätze in 66 mm
    const solutions = puzzle().filter((c) => c.slot.endsWith('.solution'));
    expect(solutions).toHaveLength(3);
    expect(new Set(solutions.map((c) => c.value)).size).toBe(3);
    for (const c of solutions) expect(SENTENCE_POOL).toContain(c.value);
  });
});
