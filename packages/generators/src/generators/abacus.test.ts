import { describe, expect, it } from 'vitest';
import type { Cell } from '@abgen/model';
import { createRng } from '../rng.js';
import { abacusGenerator, abacusCell, type AbacusConfig } from './abacus.js';

const generate = (config: Partial<AbacusConfig>, width = 170, height = 66, seed = 'a') =>
  abacusGenerator.generate(
    { range: { min: 0, max: 20 }, taskType: 'read', ...config } as AbacusConfig,
    createRng(seed),
    { width, height },
  );
const values = (cells: Cell[]) =>
  cells.filter((cell) => /^t\d+\.value$/u.test(cell.slot)).map((cell) => Number(cell.value));

describe('Rechenrahmen', () => {
  it('füllt den Rahmen mit so vielen Rechenrahmen, wie hineinpassen', () => {
    const cell = abacusCell(20);
    const cells = generate({}, cell.width * 2 + 5, cell.height * 3 + 1);
    expect(values(cells)).toHaveLength(6);
    expect(cells.find((c) => c.slot === 'size')?.value).toBe(20);
  });

  it('Ablesen: Zahl gesucht; Einzeichnen: Zahl gegeben', () => {
    expect(generate({ taskType: 'read' }).find((c) => c.slot === 't0.value')?.role).toBe(
      'solution',
    );
    expect(generate({ taskType: 'draw' }).find((c) => c.slot === 't0.value')?.role).toBe('given');
  });

  it('Zahlen im Zahlenraum, höchstens so groß wie der Rahmen, verschieden', () => {
    for (const seed of ['a', 'b', 'c', 'd']) {
      const numbers = values(generate({ range: { min: 5, max: 50 }, size: 20 }, 170, 90, seed));
      for (const n of numbers) {
        expect(n).toBeGreaterThanOrEqual(5);
        expect(n).toBeLessThanOrEqual(20);
      }
      expect(new Set(numbers).size).toBe(numbers.length);
    }
  });

  it('Hunderterrahmen: Größe folgt dem Zahlenraum, wenn sie fehlt', () => {
    const cells = generate({ range: { min: 1, max: 100 } }, 170, 140);
    expect(cells.find((c) => c.slot === 'size')?.value).toBe(100);
    expect(values(cells).some((n) => n > 20)).toBe(true);
  });

  it('warnt, wenn der Zahlenraum größer ist als der Rahmen', () => {
    const problems = abacusGenerator.validate!({
      range: { min: 0, max: 100 },
      taskType: 'read',
      size: 20,
    } as AbacusConfig);
    expect(problems.some((p) => p.path === 'range.max')).toBe(true);
  });
});
