import { describe, expect, it } from 'vitest';
import type { Cell } from '@abgen/model';
import { createRng } from '../rng.js';
import { ImpossibleConfiguration } from '../blocks.js';
import { gridPatternGenerator, GRID_PATTERN_COUNT, type GridPatternConfig } from './gridPattern.js';

const generate = (patch: Partial<GridPatternConfig>, seed = 'g', width = 170, height = 100) =>
  gridPatternGenerator.generate(
    { range: { min: 0, max: 0 }, taskType: 'mirror', ...patch } as GridPatternConfig,
    createRng(seed),
    { width, height },
  );

type Pos = [number, number];
const filled = (cells: Cell[], role: Cell['role']): Pos[] =>
  cells
    .filter((cell) => /^c\d+_\d+$/u.test(cell.slot) && cell.role === role)
    .map((cell) => cell.slot.slice(1).split('_').map(Number) as Pos);
const key = ([r, c]: Pos) => `${r}_${c}`;

function connected(points: Pos[]): boolean {
  const all = new Set(points.map(key));
  const seen = new Set([key(points[0]!)]);
  const queue = [points[0]!];
  while (queue.length) {
    const [r, c] = queue.pop()!;
    for (const next of [
      [r + 1, c],
      [r - 1, c],
      [r, c + 1],
      [r, c - 1],
    ] as Pos[]) {
      if (all.has(key(next)) && !seen.has(key(next))) {
        seen.add(key(next));
        queue.push(next);
      }
    }
  }
  return seen.size === all.size;
}

describe('Kästchenmuster', () => {
  it('Karo zu 5 mm aus dem Platz', () => {
    expect(generate({}).find((cell) => cell.slot === 'size')?.value).toBe('34x20');
  });

  it('Spiegeln senkrecht: Figur links, zusammenhängend; Lösung ist ihr Spiegelbild', () => {
    for (const seed of ['a', 'b', 'c', 'd', 'e']) {
      for (const difficulty of ['easy', 'medium', 'hard'] as const) {
        const cells = generate({ axis: 'vertical', difficulty }, seed);
        expect(cells.find((cell) => cell.slot === 'axis')?.value).toBe('v17');
        const given = filled(cells, 'given');
        const solution = filled(cells, 'solution');
        expect(given).toHaveLength(GRID_PATTERN_COUNT.mirror[difficulty]);
        expect(connected(given)).toBe(true);
        expect(given.every(([, c]) => c < 17)).toBe(true);
        expect(new Set(solution.map(key))).toEqual(
          new Set(given.map(([r, c]) => key([r, 2 * 17 - 1 - c]))),
        );
      }
    }
  });

  it('Spiegeln waagerecht: Figur oben, Lösung unten gespiegelt', () => {
    const cells = generate({ axis: 'horizontal' }, 'h');
    expect(cells.find((cell) => cell.slot === 'axis')?.value).toBe('h10');
    const given = filled(cells, 'given');
    expect(given.every(([r]) => r < 10)).toBe(true);
    expect(new Set(filled(cells, 'solution').map(key))).toEqual(
      new Set(given.map(([r, c]) => key([2 * 10 - 1 - r, c]))),
    );
  });

  it('Bandornament: zwei Muster vorgegeben, der Rest setzt es fort', () => {
    for (const seed of ['a', 'b', 'c']) {
      const cells = generate({ taskType: 'ornament', difficulty: 'medium' }, seed);
      const [top, height, width] = String(cells.find((c) => c.slot === 'band')!.value)
        .split(':')
        .map(Number) as [number, number, number];
      const given = filled(cells, 'given');
      const solution = filled(cells, 'solution');
      const unit = given.filter(([, c]) => c < width);
      expect(unit.length).toBe(GRID_PATTERN_COUNT.ornament.medium);
      for (const [r] of [...given, ...solution]) {
        expect(r).toBeGreaterThanOrEqual(top);
        expect(r).toBeLessThan(top + height);
      }
      expect(given.every(([, c]) => c < 2 * width)).toBe(true);
      const units = Math.floor(34 / width);
      const expected = new Set<string>();
      for (let k = 2; k < units; k += 1) {
        for (const [r, c] of unit) expected.add(key([r, c + k * width]));
      }
      expect(new Set(solution.map(key))).toEqual(expected);
    }
  });

  it('zu kleines Feld: verständlicher Fehler', () => {
    expect(() => generate({}, 'g', 12, 12)).toThrow(ImpossibleConfiguration);
    expect(() => generate({ taskType: 'ornament' }, 'g', 30, 30)).toThrow(ImpossibleConfiguration);
  });
});
