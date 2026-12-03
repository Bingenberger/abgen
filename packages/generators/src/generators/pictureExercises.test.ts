import { describe, expect, it } from 'vitest';
import { createRng } from '../rng.js';
import {
  pictureWriteGenerator,
  wordPictureMatchGenerator,
  type PictureWordsConfig,
} from './pictureExercises.js';

const config = (patch: Partial<PictureWordsConfig>) =>
  ({ range: { min: 0, max: 0 }, taskType: 'write', ...patch }) as PictureWordsConfig;
const pictures = { Hund: 'a-hund', Katze: 'a-katze', Maus: 'a-maus' };

describe('Schreib das Wort zum Bild', () => {
  it('nur Wörter mit Bild; Bild gegeben, Wort als Lösung', () => {
    const cells = pictureWriteGenerator.generate(
      config({ words: ['Hund', 'Igel', 'Maus'], pictures }),
      createRng('p'),
      { width: 170, height: 80 },
    );
    expect(cells).toEqual([
      { slot: 'w0.img', value: 'a-hund', role: 'given' },
      { slot: 'w0.word', value: 'Hund', role: 'solution' },
      { slot: 'w1.img', value: 'a-maus', role: 'given' },
      { slot: 'w1.word', value: 'Maus', role: 'solution' },
    ]);
  });

  it('so viele Kacheln, wie passen (40 × 40 mm)', () => {
    const many = Object.fromEntries(Array.from({ length: 20 }, (_, i) => [`W${i}`, `a${i}`]));
    const cells = pictureWriteGenerator.generate(
      config({ words: Object.keys(many), pictures: many }),
      createRng('p'),
      { width: 170, height: 80 },
    );
    // 4 Spalten × 2 Reihen
    expect(cells.filter((cell) => cell.slot.endsWith('.img'))).toHaveLength(8);
  });

  it('ohne Bilder: leer und Hinweis in der Prüfung', () => {
    const empty = config({ words: ['Hund'] });
    expect(
      pictureWriteGenerator.generate(empty, createRng('p'), { width: 170, height: 80 }),
    ).toEqual([]);
    expect(pictureWriteGenerator.validate(empty)[0]?.message).toContain('Bild');
  });
});

describe('Wort und Bild verbinden', () => {
  it('m{i} zeigt auf das Wort zum Bild l{i}', () => {
    const cells = wordPictureMatchGenerator.generate(
      config({ words: ['Hund', 'Katze', 'Maus'], pictures }),
      createRng('m'),
      { width: 170, height: 80 },
    );
    const value = (slot: string) => cells.find((cell) => cell.slot === slot)?.value;
    for (const [i, word] of ['Hund', 'Katze', 'Maus'].entries()) {
      expect(value(`l${i}`)).toBe(pictures[word as keyof typeof pictures]);
      expect(value(`r${value(`m${i}`)}`)).toBe(word);
    }
    expect(cells.find((cell) => cell.slot === 'm0')!.role).toBe('solution');
  });

  it('Wörter rechts gemischt; höchstens so viele Zeilen wie passen (24 mm)', () => {
    const many = Object.fromEntries(Array.from({ length: 10 }, (_, i) => [`W${i}`, `a${i}`]));
    const cells = wordPictureMatchGenerator.generate(
      config({ words: Object.keys(many), pictures: many }),
      createRng('m'),
      { width: 170, height: 80 },
    );
    const right = cells.filter((cell) => /^r\d+$/u.test(cell.slot)).map((cell) => cell.value);
    expect(right).toHaveLength(3);
    const left = cells.filter((cell) => /^l\d+$/u.test(cell.slot));
    expect(left).toHaveLength(3);
  });
});
