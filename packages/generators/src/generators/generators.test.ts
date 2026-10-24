import { describe, expect, it } from 'vitest';
import type { Cell, NumberHouseConfig, NumberWallConfig, OperationsConfig } from '@abgen/model';
import { createRng } from '../rng.js';
import { hasCrossing, matchesPattern, ImpossibleConfiguration } from '../blocks.js';
import { operationsGenerator } from './operations.js';
import { buildWall, numberWallGenerator } from './numberWall.js';
import { decompositions, numberHouseGenerator } from './numberHouse.js';

/** Akzeptanz 3.1: 1000 Läufe je Konfiguration ohne Regelverstoß. */
const RUNS = 1000;
const capacity = { width: 80, height: 40, maxTasks: 4 };

function cellValue(cells: Cell[], slot: string): number {
  const cell = cells.find((entry) => entry.slot === slot);
  return typeof cell?.value === 'number' ? cell.value : Number.NaN;
}

function rows(cells: Cell[]): number {
  return new Set(cells.map((cell) => cell.slot.split('.')[0])).size;
}

describe('Rechenpäckchen (3.3)', () => {
  const base: OperationsConfig = {
    range: { min: 0, max: 20 },
    taskType: 'result',
    operations: ['add'],
  };

  it('bleibt in 1000 Läufen im Zahlenraum', () => {
    for (let run = 0; run < RUNS; run += 1) {
      const cells = operationsGenerator.generate(base, createRng('plus', run), capacity);
      for (let row = 0; row < 4; row += 1) {
        const a = cellValue(cells, `r${row}.first`);
        const b = cellValue(cells, `r${row}.second`);
        const result = cellValue(cells, `r${row}.result`);
        expect(a + b).toBe(result);
        expect(result).toBeLessThanOrEqual(20);
        expect(a).toBeGreaterThanOrEqual(0);
      }
    }
  });

  it('hält Übergänge ein (mit und ohne Zehnerübergang)', () => {
    for (const wanted of ['with', 'without'] as const) {
      const config: OperationsConfig = {
        ...base,
        range: { min: 1, max: 100 },
        crossing: { tens: wanted },
      };
      for (let run = 0; run < RUNS; run += 1) {
        const cells = operationsGenerator.generate(config, createRng(wanted, run), capacity);
        for (let row = 0; row < 4; row += 1) {
          const a = cellValue(cells, `r${row}.first`);
          const b = cellValue(cells, `r${row}.second`);
          expect(hasCrossing(a, b, 'add', 'tens')).toBe(wanted === 'with');
        }
      }
    }
  });

  it('befolgt Ziffernmuster je Operand', () => {
    const config: OperationsConfig = {
      ...base,
      range: { min: 10, max: 99 },
      operations: ['add'],
      patterns: { a: 'x0' },
    };
    for (let run = 0; run < 200; run += 1) {
      const cells = operationsGenerator.generate(config, createRng('muster', run), capacity);
      for (let row = 0; row < 4; row += 1) {
        expect(matchesPattern(cellValue(cells, `r${row}.first`), 'x0')).toBe(true);
      }
    }
  });

  it('nutzt nur gewählte Einmaleins-Reihen', () => {
    const config: OperationsConfig = {
      range: { min: 1, max: 100 },
      taskType: 'result',
      operations: ['mul'],
      timesTables: [3, 7],
    };
    for (let run = 0; run < 200; run += 1) {
      const cells = operationsGenerator.generate(config, createRng('reihen', run), capacity);
      for (let row = 0; row < 4; row += 1) {
        expect([3, 7]).toContain(cellValue(cells, `r${row}.first`));
      }
    }
  });

  it('teilt mit Rest nur, wenn es erlaubt ist', () => {
    const withRemainder: OperationsConfig = {
      range: { min: 1, max: 100 },
      taskType: 'result',
      operations: ['div'],
      remainder: true,
    };
    let seenRemainder = false;
    for (let run = 0; run < 200; run += 1) {
      const cells = operationsGenerator.generate(withRemainder, createRng('rest', run), capacity);
      for (let row = 0; row < 4; row += 1) {
        const a = cellValue(cells, `r${row}.first`);
        const b = cellValue(cells, `r${row}.second`);
        const result = cellValue(cells, `r${row}.result`);
        const remainderCell = cells.find((cell) => cell.slot === `r${row}.remainder`);
        const remainder = typeof remainderCell?.value === 'number' ? remainderCell.value : 0;
        expect(b * result + remainder).toBe(a);
        expect(remainder).toBeLessThan(b);
        if (remainder > 0) seenRemainder = true;
      }
    }
    expect(seenRemainder).toBe(true);

    const withoutRemainder: OperationsConfig = { ...withRemainder, remainder: false };
    for (let run = 0; run < 100; run += 1) {
      const cells = operationsGenerator.generate(
        withoutRemainder,
        createRng('glatt', run),
        capacity,
      );
      expect(cells.some((cell) => cell.slot.endsWith('.remainder'))).toBe(false);
    }
  });

  it('setzt die Lücke nach Aufgabentyp', () => {
    const forType = (taskType: string) =>
      operationsGenerator.generate({ ...base, taskType }, createRng('typ', 1), capacity);

    const result = forType('result');
    expect(result.find((cell) => cell.slot === 'r0.result')?.role).toBe('solution');
    expect(result.find((cell) => cell.slot === 'r0.first')?.role).toBe('given');

    const first = forType('first');
    expect(first.find((cell) => cell.slot === 'r0.first')?.role).toBe('solution');
    expect(first.find((cell) => cell.slot === 'r0.result')?.role).toBe('given');
  });

  it('baut schöne Päckchen als Analogie', () => {
    const config: OperationsConfig = {
      range: { min: 1, max: 1000 },
      taskType: 'result',
      operations: ['add'],
      strategy: 'analogy',
    };
    const cells = operationsGenerator.generate(config, createRng('analogie', 3), capacity);
    const first = cellValue(cells, 'r0.first');
    expect(cellValue(cells, 'r1.first')).toBe(first * 10);
    expect(cellValue(cells, 'r2.first')).toBe(first * 100);
  });

  it('baut Umkehraufgaben', () => {
    const config: OperationsConfig = {
      range: { min: 1, max: 100 },
      taskType: 'result',
      operations: ['add'],
      strategy: 'inverse',
    };
    const cells = operationsGenerator.generate(config, createRng('umkehr', 5), capacity);
    expect(cells.find((cell) => cell.slot === 'r0.operator')?.value).toBe('+');
    expect(cells.find((cell) => cell.slot === 'r1.operator')?.value).toBe('−');
    expect(cellValue(cells, 'r1.first')).toBe(cellValue(cells, 'r0.result'));
  });

  it('füllt das Feld nach seiner Höhe', () => {
    const cells = operationsGenerator.generate(base, createRng('hoehe'), {
      width: 80,
      height: 40,
    });
    expect(rows(cells)).toBe(5);
  });

  it('liefert bei widersprüchlichen Angaben Warnungen statt Endlosschleife', () => {
    const impossible: OperationsConfig = {
      range: { min: 1, max: 9 },
      taskType: 'result',
      operations: ['add'],
      patterns: { a: 'x0' },
    };
    expect(
      operationsGenerator.validate(impossible).some((entry) => entry.severity === 'error'),
    ).toBe(true);

    const started = Date.now();
    expect(() =>
      operationsGenerator.generate(
        { range: { min: 90, max: 99 }, taskType: 'result', operations: ['add'] },
        createRng('eng'),
        capacity,
      ),
    ).toThrow(ImpossibleConfiguration);
    expect(Date.now() - started).toBeLessThan(5000);
  });

  it('warnt bei fehlender Rechenart', () => {
    const warnings = operationsGenerator.validate({
      range: { min: 0, max: 20 },
      taskType: 'result',
      operations: [],
    });
    expect(warnings.some((entry) => entry.path === 'operations')).toBe(true);
  });
});

describe('Zahlenmauer (3.3)', () => {
  const config: NumberWallConfig = {
    range: { min: 0, max: 100 },
    taskType: 'base',
    levels: 3,
    operation: 'add',
  };

  it('rechnet in 1000 Läufen korrekt nach oben', () => {
    for (let run = 0; run < RUNS; run += 1) {
      const cells = numberWallGenerator.generate(config, createRng('mauer', run), capacity);
      const value = (row: number, col: number) => cellValue(cells, `r${row}c${col}`);
      expect(value(1, 0)).toBe(value(0, 0) + value(0, 1));
      expect(value(1, 1)).toBe(value(0, 1) + value(0, 2));
      expect(value(2, 0)).toBe(value(1, 0) + value(1, 1));
      expect(value(2, 0)).toBeLessThanOrEqual(100);
    }
  });

  it('baut die Mauer aus der Grundreihe', () => {
    expect(buildWall([3, 5, 4], 'add').rows).toEqual([[3, 5, 4], [8, 9], [17]]);
    expect(buildWall([2, 3], 'mul').rows).toEqual([[2, 3], [6]]);
  });

  it('gibt bei „Basis“ die Grundreihe vor', () => {
    const cells = numberWallGenerator.generate(config, createRng('basis'), capacity);
    expect(
      cells.filter((cell) => cell.slot.startsWith('r0')).every((cell) => cell.role === 'given'),
    ).toBe(true);
    expect(cells.find((cell) => cell.slot === 'r2c0')?.role).toBe('solution');
  });

  it('gibt bei „Dach“ das Dach vor und lässt unten eine Lücke', () => {
    const cells = numberWallGenerator.generate(
      { ...config, taskType: 'roof' },
      createRng('dach'),
      capacity,
    );
    expect(cells.find((cell) => cell.slot === 'r2c0')?.role).toBe('given');
    expect(
      cells.filter((cell) => cell.slot.startsWith('r0') && cell.role === 'solution'),
    ).toHaveLength(1);
  });

  it('warnt, wenn das Dach aus dem Zahlenraum läuft', () => {
    const warnings = numberWallGenerator.validate({
      ...config,
      range: { min: 5, max: 20 },
      levels: 4,
    });
    expect(warnings.some((entry) => entry.severity === 'error')).toBe(true);
  });

  it('bleibt bei gleichem Seed gleich', () => {
    const first = numberWallGenerator.generate(config, createRng('gleich'), capacity);
    const second = numberWallGenerator.generate(config, createRng('gleich'), capacity);
    expect(second).toEqual(first);
  });
});

describe('Zahlenhaus (3.3)', () => {
  const config: NumberHouseConfig = {
    range: { min: 5, max: 10 },
    taskType: 'halves',
    floors: 3,
  };

  it('zerlegt in 1000 Läufen passend zum Dach', () => {
    for (let run = 0; run < RUNS; run += 1) {
      const cells = numberHouseGenerator.generate(config, createRng('haus', run), capacity);
      const roof = cellValue(cells, 'roof');
      for (let floor = 0; floor < config.floors; floor += 1) {
        expect(cellValue(cells, `f${floor}.left`) + cellValue(cells, `f${floor}.right`)).toBe(roof);
      }
    }
  });

  it('zeigt bei „Hälften“ je Stockwerk eine Zahl', () => {
    const cells = numberHouseGenerator.generate(config, createRng('haelften'), capacity);
    for (let floor = 0; floor < config.floors; floor += 1) {
      const left = cells.find((cell) => cell.slot === `f${floor}.left`)!;
      const right = cells.find((cell) => cell.slot === `f${floor}.right`)!;
      expect([left.role, right.role].sort()).toEqual(['given', 'solution']);
    }
  });

  it('lässt bei „Dach“ die Zielzahl suchen', () => {
    const cells = numberHouseGenerator.generate(
      { ...config, taskType: 'roof' },
      createRng('dachhaus'),
      capacity,
    );
    expect(cells.find((cell) => cell.slot === 'roof')?.role).toBe('solution');
    expect(
      cells.filter((cell) => cell.slot !== 'roof').every((cell) => cell.role === 'given'),
    ).toBe(true);
  });

  it('kennt alle Zerlegungen', () => {
    expect(decompositions(4, false)).toEqual([
      [1, 3],
      [2, 2],
      [3, 1],
    ]);
    expect(decompositions(2, true)).toEqual([
      [0, 2],
      [1, 1],
      [2, 0],
    ]);
  });

  it('warnt, wenn es zu wenige Zerlegungen gibt', () => {
    const warnings = numberHouseGenerator.validate({
      ...config,
      range: { min: 3, max: 3 },
      floors: 9,
    });
    expect(warnings.some((entry) => entry.severity === 'error')).toBe(true);
  });
});
