import { describe, expect, it } from 'vitest';
import type { Cell } from '@abgen/model';
import { seedFor } from '../rng.js';
import type { Capacity } from '../contract.js';
import {
  applyOperator,
  arithmeticTableGenerator,
  arrowChainGenerator,
  numberChainGenerator,
  numberTriangleGenerator,
} from './structures.js';
import {
  allowedMinutes,
  clockGenerator,
  FRAME_SIZE,
  hundredChartGenerator,
  hundredFrameGenerator,
  numberLineGenerator,
  tenFrameGenerator,
  twentyFrameGenerator,
} from './representations.js';
import {
  comparisonGenerator,
  decompositionGenerator,
  digitsOf,
  partialWrittenMethodGenerator,
  writtenMethodGenerator,
} from './methods.js';

/** Property-Tests der Felder aus Phase 6.1: 200 Läufe je Konfiguration. */
const RUNS = 200;
const capacity: Capacity = { width: 180, height: 120 };

const rng = (run: number) => seedFor({ documentSeed: 4711, itemId: 'it-1', reseed: run });

function value(cells: Cell[], slot: string): string | number | null {
  return cells.find((cell) => cell.slot === slot)?.value ?? null;
}

function numberAt(cells: Cell[], slot: string): number {
  const found = value(cells, slot);
  expect(typeof found).toBe('number');
  return found as number;
}

describe('Rechendreieck', () => {
  it('rechnet die Seiten aus den Ecken', () => {
    for (let run = 0; run < RUNS; run += 1) {
      const cells = numberTriangleGenerator.generate(
        { range: { min: 1, max: 20 }, taskType: 'corners', operation: 'add' },
        rng(run),
        capacity,
      );
      const corners = [0, 1, 2].map((index) => numberAt(cells, `corner${index}`));
      for (let index = 0; index < 3; index += 1) {
        expect(numberAt(cells, `edge${index}`)).toBe(corners[index]! + corners[(index + 1) % 3]!);
      }
      expect(cells.filter((cell) => cell.role === 'solution')).toHaveLength(3);
    }
  });

  it('kann auch multiplizieren und die Ecken suchen lassen', () => {
    const cells = numberTriangleGenerator.generate(
      { range: { min: 1, max: 100 }, taskType: 'edges', operation: 'mul' },
      rng(1),
      capacity,
    );
    const corners = [0, 1, 2].map((index) => numberAt(cells, `corner${index}`));
    expect(numberAt(cells, 'edge0')).toBe(corners[0]! * corners[1]!);
    expect(cells.find((cell) => cell.slot === 'corner0')?.role).toBe('solution');
  });

  it('warnt bei zu kleinem Zahlenraum', () => {
    expect(
      numberTriangleGenerator.validate({ range: { min: 0, max: 2 }, taskType: 'corners' }),
    ).not.toHaveLength(0);
  });
});

describe('Pfeilbild', () => {
  it('bleibt im Zahlenraum und rechnet die Pfeile richtig', () => {
    for (let run = 0; run < RUNS; run += 1) {
      const cells = arrowChainGenerator.generate(
        { range: { min: 0, max: 100 }, taskType: 'result', boxes: 4, operations: ['add', 'sub'] },
        rng(run),
        capacity,
      );
      const numbers = [0, 1, 2, 3].map((index) => numberAt(cells, `n${index}`));
      for (const entry of numbers) {
        expect(entry).toBeGreaterThanOrEqual(0);
        expect(entry).toBeLessThanOrEqual(100);
      }
      for (let index = 0; index < 3; index += 1) {
        const operator = String(value(cells, `op${index}`));
        const operand = Number(operator.slice(1));
        const operation = operator.startsWith('+') ? 'add' : 'sub';
        expect(applyOperator(numbers[index]!, operation, operand)).toBe(numbers[index + 1]);
      }
    }
  });

  it('gibt bei „start“ die letzte Zahl vor', () => {
    const cells = arrowChainGenerator.generate(
      { range: { min: 0, max: 50 }, taskType: 'start', boxes: 3, operations: ['add'] },
      rng(2),
      capacity,
    );
    expect(cells.find((cell) => cell.slot === 'n2')?.role).toBe('given');
    expect(cells.find((cell) => cell.slot === 'n0')?.role).toBe('solution');
  });
});

describe('Zahlenkette', () => {
  it('hält die Schrittweite ein', () => {
    for (let run = 0; run < RUNS; run += 1) {
      const cells = numberChainGenerator.generate(
        { range: { min: 0, max: 100 }, taskType: 'forward', length: 5, operation: 'add' },
        rng(run),
        capacity,
      );
      const step = numberAt(cells, 'step');
      const numbers = [0, 1, 2, 3, 4].map((index) => numberAt(cells, `n${index}`));
      for (let index = 1; index < numbers.length; index += 1) {
        expect(numbers[index]! - numbers[index - 1]!).toBe(step);
      }
      expect(numbers[numbers.length - 1]).toBeLessThanOrEqual(100);
    }
  });

  it('kann auch verdoppeln', () => {
    const cells = numberChainGenerator.generate(
      { range: { min: 1, max: 100 }, taskType: 'forward', length: 4, operation: 'mul', step: 2 },
      rng(3),
      capacity,
    );
    const numbers = [0, 1, 2, 3].map((index) => numberAt(cells, `n${index}`));
    expect(numbers[1]).toBe(numbers[0]! * 2);
    expect(numbers[3]).toBe(numbers[2]! * 2);
  });
});

describe('Rechentabelle', () => {
  it('füllt die Tabelle passend zum Operator', () => {
    for (let run = 0; run < RUNS; run += 1) {
      const cells = arithmeticTableGenerator.generate(
        { range: { min: 0, max: 100 }, taskType: 'cells', operation: 'add', rows: 3, cols: 3 },
        rng(run),
        capacity,
      );
      for (let row = 0; row < 3; row += 1) {
        for (let col = 0; col < 3; col += 1) {
          expect(numberAt(cells, `c${row}_${col}`)).toBe(
            numberAt(cells, `h.r${row}`) + numberAt(cells, `h.c${col}`),
          );
        }
      }
    }
  });

  it('verdeckt Kopfwerte auf Wunsch', () => {
    const cells = arithmeticTableGenerator.generate(
      {
        range: { min: 0, max: 100 },
        taskType: 'cells',
        operation: 'add',
        rows: 2,
        cols: 2,
        hiddenHeaders: 2,
      },
      rng(4),
      capacity,
    );
    const headers = cells.filter((cell) => cell.slot.startsWith('h.'));
    expect(headers.filter((cell) => cell.role === 'solution')).toHaveLength(2);
  });
});

describe('Punktefelder', () => {
  const frames = [
    ['tenFrame', tenFrameGenerator],
    ['twentyFrame', twentyFrameGenerator],
    ['hundredFrame', hundredFrameGenerator],
  ] as const;

  it.each(frames)('zeichnet %s mit passender Punktzahl', (kind, generator) => {
    const size = FRAME_SIZE[kind];
    for (let run = 0; run < 50; run += 1) {
      const cells = generator.generate(
        { range: { min: 1, max: size.cols * size.rows }, taskType: 'dots', operation: 'add' },
        rng(run),
        capacity,
      );
      const dots = cells.filter((cell) => cell.slot.startsWith('p'));
      expect(dots).toHaveLength(size.cols * size.rows);
      const a = dots.filter((cell) => cell.value === 'a').length;
      const b = dots.filter((cell) => cell.value === 'b').length;
      expect(a).toBe(numberAt(cells, 'task.first'));
      expect(b).toBe(numberAt(cells, 'task.second'));
      expect(numberAt(cells, 'task.result')).toBe(a + b);
    }
  });

  it('streicht beim Abziehen die richtigen Punkte durch', () => {
    for (let run = 0; run < 50; run += 1) {
      const cells = tenFrameGenerator.generate(
        { range: { min: 2, max: 10 }, taskType: 'dots', operation: 'sub' },
        rng(run),
        capacity,
      );
      const crossed = cells.filter((cell) => cell.value === 'x').length;
      expect(crossed).toBe(numberAt(cells, 'task.second'));
      expect(numberAt(cells, 'task.result')).toBe(
        numberAt(cells, 'task.first') - numberAt(cells, 'task.second'),
      );
    }
  });
});

describe('Hundertertafel', () => {
  it('zählt zeilenweise und zeigt nur einen Teil', () => {
    const cells = hundredChartGenerator.generate(
      {
        range: { min: 1, max: 100 },
        taskType: 'fill',
        rows: 10,
        cols: 10,
        visible: 'random',
        visibleCount: 20,
      },
      rng(5),
      capacity,
    );
    expect(cells).toHaveLength(100);
    expect(numberAt(cells, 'c0_0')).toBe(1);
    expect(numberAt(cells, 'c9_9')).toBe(100);
    expect(cells.filter((cell) => cell.role === 'given')).toHaveLength(20);
  });

  it('kann eine ganze Zeile zeigen und bei 101 beginnen', () => {
    const cells = hundredChartGenerator.generate(
      {
        range: { min: 101, max: 200 },
        taskType: 'fill',
        rows: 10,
        cols: 10,
        visible: 'row',
        start: 101,
      },
      rng(6),
      capacity,
    );
    expect(numberAt(cells, 'c0_0')).toBe(101);
    expect(cells.filter((cell) => cell.role === 'given')).toHaveLength(10);
  });
});

describe('Zahlenstrahl', () => {
  it('setzt Striche im Abstand der Schrittweite', () => {
    const cells = numberLineGenerator.generate(
      { range: { min: 0, max: 20 }, taskType: 'labels', step: 1, labelEvery: 5 },
      rng(7),
      capacity,
    );
    expect(cells.filter((cell) => cell.slot.startsWith('t'))).toHaveLength(21);
    expect(numberAt(cells, 't0')).toBe(0);
    expect(numberAt(cells, 't20')).toBe(20);
    // Zwischenstriche bleiben ohne Beschriftung.
    expect(cells.find((cell) => cell.slot === 't3')?.role).toBe('blank');
  });

  it('zeichnet Sprungbögen', () => {
    const cells = numberLineGenerator.generate(
      {
        range: { min: 0, max: 20 },
        taskType: 'jumps',
        step: 1,
        labelEvery: 5,
        jumps: 3,
        jumpWidth: 5,
      },
      rng(8),
      capacity,
    );
    expect(value(cells, 'j0')).toBe('0→5');
    expect(value(cells, 'j1')).toBe('5→10');
    expect(value(cells, 'j2')).toBe('10→15');
  });

  it('warnt bei zu vielen Strichen', () => {
    expect(
      numberLineGenerator.validate({ range: { min: 0, max: 1000 }, taskType: 'labels', step: 1 }),
    ).not.toHaveLength(0);
  });
});

describe('Uhr', () => {
  it('hält die erlaubten Minuten ein', () => {
    for (let run = 0; run < RUNS; run += 1) {
      const cells = clockGenerator.generate(
        {
          range: { min: 0, max: 12 },
          taskType: 'read',
          given: 'hands',
          restrict: 'quarter',
          twoTimes: false,
        },
        rng(run),
        capacity,
      );
      const minute = numberAt(cells, 't0.minute');
      expect(allowedMinutes('quarter')).toContain(minute);
      const hour = numberAt(cells, 't0.hour');
      expect(value(cells, 't0.text')).toBe(`${hour}:${String(minute).padStart(2, '0')}`);
    }
  });

  it('zeigt auf Wunsch zwei Uhrzeiten und dreht die Aufgabe um', () => {
    const cells = clockGenerator.generate(
      {
        range: { min: 0, max: 12 },
        taskType: 'set',
        given: 'text',
        restrict: 'half',
        twoTimes: true,
      },
      rng(9),
      capacity,
    );
    expect(cells.filter((cell) => cell.slot.endsWith('.text'))).toHaveLength(2);
    expect(cells.find((cell) => cell.slot === 't0.text')?.role).toBe('given');
    expect(cells.find((cell) => cell.slot === 't0.hour')?.role).toBe('solution');
  });
});

describe('Schriftliche Verfahren', () => {
  it('stellt die Ziffern stellengerecht und rechnet richtig', () => {
    for (let run = 0; run < 100; run += 1) {
      const cells = writtenMethodGenerator.generate(
        {
          range: { min: 100, max: 999 },
          taskType: 'standard',
          operation: 'add',
          operands: 2,
          carry: true,
        },
        rng(run),
        capacity,
      );
      const read = (prefix: string) =>
        Number(
          cells
            .filter((cell) => cell.slot.startsWith(`${prefix}.d`))
            .sort((a, b) => a.slot.localeCompare(b.slot))
            .map((cell) => cell.value)
            .join(''),
        );
      expect(read('a0') + read('a1')).toBe(read('r'));
      expect(cells.some((cell) => cell.slot.startsWith('c.d'))).toBe(true);
    }
  });

  it('zerlegt Zahlen in Ziffern', () => {
    expect(digitsOf(407, 3)).toEqual([4, 0, 7]);
    expect(digitsOf(7, 3)).toEqual([-1, -1, 7]);
  });

  it('kann subtrahieren, ohne negativ zu werden', () => {
    for (let run = 0; run < 50; run += 1) {
      const cells = writtenMethodGenerator.generate(
        {
          range: { min: 100, max: 999 },
          taskType: 'standard',
          operation: 'sub',
          operands: 2,
          carry: false,
        },
        rng(run),
        capacity,
      );
      const digits = cells.filter((cell) => cell.slot.startsWith('r.d'));
      expect(digits.length).toBeGreaterThan(0);
      for (const digit of digits) expect(Number(digit.value)).toBeGreaterThanOrEqual(0);
    }
  });
});

describe('Halbschriftliches Rechnen', () => {
  it('zerlegt den zweiten Summanden in Zehner und Einer', () => {
    for (let run = 0; run < RUNS; run += 1) {
      const cells = partialWrittenMethodGenerator.generate(
        { range: { min: 11, max: 100 }, taskType: 'steps', operation: 'add', showSigns: true },
        rng(run),
        capacity,
      );
      const first = numberAt(cells, 'task.first');
      const second = numberAt(cells, 'task.second');
      expect(numberAt(cells, 'task.result')).toBe(first + second);
      expect(String(value(cells, 's0.text'))).toContain(`${first} +`);
      expect(String(value(cells, 's1.text'))).toContain(`= ${first + second}`);
    }
  });
});

describe('Zerlegungsaufgabe', () => {
  it('zerlegt am Zehner', () => {
    for (let run = 0; run < 100; run += 1) {
      const cells = decompositionGenerator.generate(
        {
          range: { min: 1, max: 100 },
          taskType: 'steps',
          crossing: 10,
          count: 3,
          operation: 'add',
        },
        rng(run),
        capacity,
      );
      for (let row = 0; row < 3; row += 1) {
        const first = numberAt(cells, `r${row}.first`);
        const second = numberAt(cells, `r${row}.second`);
        const partA = numberAt(cells, `r${row}.partA`);
        const partB = numberAt(cells, `r${row}.partB`);
        expect(partA + partB).toBe(second);
        // Der erste Teil füllt bis zum Zehner auf.
        expect((first + partA) % 10).toBe(0);
        expect(numberAt(cells, `r${row}.result`)).toBe(first + second);
      }
    }
  });
});

describe('Vergleichsaufgabe', () => {
  it('setzt das passende Zeichen', () => {
    for (let run = 0; run < 100; run += 1) {
      const cells = comparisonGenerator.generate(
        { range: { min: 0, max: 100 }, taskType: 'sign', count: 6, allowEqual: true },
        rng(run),
        capacity,
      );
      for (let row = 0; row < 6; row += 1) {
        const left = numberAt(cells, `r${row}.left`);
        const right = numberAt(cells, `r${row}.right`);
        const sign = String(value(cells, `r${row}.sign`));
        if (sign === '<') expect(left).toBeLessThan(right);
        else if (sign === '>') expect(left).toBeGreaterThan(right);
        else expect(left).toBe(right);
      }
    }
  });

  it('verteilt die Zeichen gleichmäßig', () => {
    const cells = comparisonGenerator.generate(
      { range: { min: 0, max: 100 }, taskType: 'sign', count: 9, allowEqual: true },
      rng(10),
      capacity,
    );
    const signs = cells.filter((cell) => cell.slot.endsWith('.sign')).map((cell) => cell.value);
    for (const sign of ['<', '>', '=']) {
      expect(signs.filter((entry) => entry === sign)).toHaveLength(3);
    }
  });
});
