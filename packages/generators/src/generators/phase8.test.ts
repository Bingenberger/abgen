import { describe, expect, it } from 'vitest';
import type { Cell } from '@abgen/model';
import { seedFor } from '../rng.js';
import type { Capacity } from '../contract.js';
import {
  calcWheelGenerator,
  geoboardGenerator,
  magicSquare,
  magicSquareGenerator,
  magicSum,
  multiplicationGridGenerator,
  operatorWheelGenerator,
  polygonArea,
  polygonPerimeter,
} from './advanced.js';

/** Property-Tests der Felder aus Phase 8.1. */
const RUNS = 100;
const capacity: Capacity = { width: 180, height: 120 };
const rng = (run: number) => seedFor({ documentSeed: 4711, itemId: 'it-1', reseed: run });

function value(cells: Cell[], slot: string): string | number | null {
  return cells.find((cell) => cell.slot === slot)?.value ?? null;
}
const numberAt = (cells: Cell[], slot: string) => Number(value(cells, slot));

describe('Magisches Quadrat', () => {
  it('hat in jeder Zeile, Spalte und Diagonale dieselbe Summe', () => {
    for (const size of [3, 5] as const) {
      const square = magicSquare(size, 1, 1);
      const sum = magicSum(square);
      for (let index = 0; index < size; index += 1) {
        expect(square[index]!.reduce((total, entry) => total + entry, 0)).toBe(sum);
        expect(square.reduce((total, row) => total + row[index]!, 0)).toBe(sum);
      }
      expect(square.reduce((total, row, index) => total + row[index]!, 0)).toBe(sum);
      expect(square.reduce((total, row, index) => total + row[size - 1 - index]!, 0)).toBe(sum);
    }
  });

  it('zeigt einen Teil der Felder und nennt die Zauberzahl', () => {
    for (let run = 0; run < RUNS; run += 1) {
      const cells = magicSquareGenerator.generate(
        { range: { min: 1, max: 100 }, taskType: 'fill', size: 3, givenCount: 4 },
        rng(run),
        capacity,
      );
      const given = cells.filter((cell) => cell.slot.startsWith('c') && cell.role === 'given');
      expect(given).toHaveLength(4);
      const row0 = [0, 1, 2].map((col) => numberAt(cells, `c0_${col}`));
      expect(row0.reduce((total, entry) => total + entry, 0)).toBe(numberAt(cells, 'sum'));
    }
  });
});

describe('Operatorfeld', () => {
  it('rechnet jeden Strahl mit demselben Operator', () => {
    for (let run = 0; run < RUNS; run += 1) {
      const cells = operatorWheelGenerator.generate(
        { range: { min: 0, max: 100 }, taskType: 'out', operation: 'add', spokes: 5 },
        rng(run),
        capacity,
      );
      const center = String(value(cells, 'center'));
      const operand = Number(center.slice(1));
      for (let index = 0; index < 5; index += 1) {
        expect(numberAt(cells, `out${index}`)).toBe(numberAt(cells, `in${index}`) + operand);
      }
    }
  });

  it('kann die Mitte verstecken', () => {
    const cells = operatorWheelGenerator.generate(
      { range: { min: 0, max: 50 }, taskType: 'out', operation: 'add', withCenter: false },
      rng(1),
      capacity,
    );
    expect(cells.find((cell) => cell.slot === 'center')?.role).toBe('solution');
  });
});

describe('Rechenrad', () => {
  it('rechnet Ring für Ring weiter', () => {
    for (let run = 0; run < RUNS; run += 1) {
      const cells = calcWheelGenerator.generate(
        { range: { min: 1, max: 100 }, taskType: 'rings', rings: 2, segments: 4, operation: 'add' },
        rng(run),
        capacity,
      );
      const operator = String(value(cells, 'op0'));
      const operand = Number(operator.slice(1));
      for (let segment = 0; segment < 4; segment += 1) {
        expect(numberAt(cells, `r1s${segment}`)).toBe(numberAt(cells, `r0s${segment}`) + operand);
      }
    }
  });

  it('kennt zwei Arten von Lücken', () => {
    const ringwise = calcWheelGenerator.generate(
      { range: { min: 1, max: 100 }, taskType: 'rings', rings: 2, segments: 4, gaps: 'ring' },
      rng(2),
      capacity,
    );
    expect(
      ringwise.filter((cell) => cell.slot.startsWith('r0s')).every((cell) => cell.role === 'given'),
    ).toBe(true);

    const alternating = calcWheelGenerator.generate(
      {
        range: { min: 1, max: 100 },
        taskType: 'rings',
        rings: 2,
        segments: 4,
        gaps: 'alternating',
      },
      rng(3),
      capacity,
    );
    const inner = alternating.filter((cell) => cell.slot.startsWith('r0s'));
    expect(inner.some((cell) => cell.role === 'solution')).toBe(true);
  });
});

describe('Mal-Tabelle mit Summen', () => {
  it('rechnet Produkte, Summen und Kontrollzahl', () => {
    for (let run = 0; run < RUNS; run += 1) {
      const cells = multiplicationGridGenerator.generate(
        { range: { min: 1, max: 100 }, taskType: 'grid', rows: 3, cols: 3, level: 'medium' },
        rng(run),
        capacity,
      );
      let total = 0;
      for (let row = 0; row < 3; row += 1) {
        let rowSum = 0;
        for (let col = 0; col < 3; col += 1) {
          const product = numberAt(cells, `c${row}_${col}`);
          expect(product).toBe(numberAt(cells, `f.r${row}`) * numberAt(cells, `f.c${col}`));
          rowSum += product;
        }
        expect(numberAt(cells, `s.r${row}`)).toBe(rowSum);
        total += rowSum;
      }
      expect(numberAt(cells, 'check')).toBe(total);
    }
  });

  it('versteckt die Kontrollzahl auf der schweren Stufe', () => {
    const cells = multiplicationGridGenerator.generate(
      { range: { min: 1, max: 100 }, taskType: 'grid', rows: 2, cols: 2, level: 'hard' },
      rng(4),
      capacity,
    );
    expect(cells.find((cell) => cell.slot === 'check')?.role).toBe('solution');
  });
});

describe('Geobrett', () => {
  it('rechnet Fläche und Umfang eines Gitterpolygons', () => {
    const square = [
      { x: 0, y: 0 },
      { x: 2, y: 0 },
      { x: 2, y: 2 },
      { x: 0, y: 2 },
    ];
    expect(polygonArea(square)).toBe(4);
    expect(polygonPerimeter(square)).toBe(8);
    expect(
      polygonArea([
        { x: 0, y: 0 },
        { x: 2, y: 0 },
        { x: 0, y: 2 },
      ]),
    ).toBe(2);
  });

  it('bleibt im Nagelraster', () => {
    for (let run = 0; run < RUNS; run += 1) {
      const cells = geoboardGenerator.generate(
        { range: { min: 0, max: 25 }, taskType: 'area', pins: 5 },
        rng(run),
        capacity,
      );
      const points = cells.filter((cell) => /^p\d+$/u.test(cell.slot));
      expect(points.length).toBeGreaterThanOrEqual(3);
      for (const point of points) {
        const [x, y] = String(point.value).split(',').map(Number);
        expect(x).toBeGreaterThanOrEqual(0);
        expect(x).toBeLessThan(5);
        expect(y).toBeGreaterThanOrEqual(0);
        expect(y).toBeLessThan(5);
      }
      expect(numberAt(cells, 'answer')).toBeGreaterThan(0);
    }
  });

  it('spiegelt an der Achse', () => {
    const cells = geoboardGenerator.generate(
      { range: { min: 0, max: 25 }, taskType: 'mirror', pins: 5 },
      rng(5),
      capacity,
    );
    const axis = String(value(cells, 'axis'));
    const source = String(value(cells, 'p0')).split(',').map(Number);
    const mirrored = String(value(cells, 'm0')).split(',').map(Number);
    if (axis === 'vertical') {
      expect(mirrored[0]).toBe(4 - source[0]!);
      expect(mirrored[1]).toBe(source[1]);
    } else {
      expect(mirrored[0]).toBe(source[0]);
      expect(mirrored[1]).toBe(4 - source[1]!);
    }
  });

  it('nennt die Koordinaten', () => {
    const cells = geoboardGenerator.generate(
      { range: { min: 0, max: 25 }, taskType: 'coordinates', pins: 5 },
      rng(6),
      capacity,
    );
    expect(String(value(cells, 'coord0'))).toMatch(/^\(\d+\|\d+\)$/);
  });
});
