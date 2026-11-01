import { describe, expect, it } from 'vitest';
import type { TaskItem } from '@abgen/model';
import { createRng } from './rng.js';
import { moneyGenerator, splitAmount } from './generators/formats.js';
import { writtenMethodGenerator } from './generators/methods.js';
import { numberWallGenerator } from './generators/numberWall.js';
import { operationsGenerator } from './generators/operations.js';
import { solveTask } from './solve.js';

const capacity = { width: 150, height: 40, maxTasks: 4 };
describe('Fachliche Gegenbeispiele aus dem Grundschul-Audit', () => {
  it('zeigt bei Scheinen nur vollständig darstellbare Beträge', () => {
    for (let seed = 0; seed < 100; seed++) {
      const cells = moneyGenerator.generate(
        { range: { min: 0, max: 20 }, taskType: 'read', pieces: 'notes', maxCents: 2000, count: 1 },
        createRng(seed),
        capacity,
      );
      const amount = String(cells.find((c) => c.slot === 'r0.amount')!.value);
      const cents = Math.round(Number(amount.replace(' €', '').replace(',', '.')) * 100);
      const actual = cells
        .filter((c) => /^r0\.c\d+$/.test(c.slot))
        .reduce((sum, c) => sum + Number(c.value), 0);
      expect(actual).toBe(cents);
      expect(splitAmount(cents, [500, 1000, 2000])).not.toHaveLength(0);
    }
  });
  it('verhindert Überträge auch bei Zehnern und Hundertern', () => {
    for (let seed = 0; seed < 100; seed++) {
      const cells = writtenMethodGenerator.generate(
        {
          range: { min: 100, max: 999 },
          taskType: 'standard',
          operation: 'add',
          operands: 2,
          carry: false,
        },
        createRng(seed),
        capacity,
      );
      for (let digit = 0; digit < 3; digit++)
        expect(
          cells
            .filter((c) => /^a\d+\.d\d+$/.test(c.slot) && c.slot.endsWith(`d${digit}`))
            .reduce((sum, c) => sum + Number(c.value), 0),
        ).toBeLessThan(10);
    }
  });
  it('gibt gemischten Zahlenmauern genug eindeutige Vorgaben', () => {
    for (let seed = 0; seed < 100; seed++) {
      const config = {
        range: { min: 1, max: 20 },
        taskType: 'mixed',
        levels: 3,
        operation: 'add' as const,
      };
      const cells = numberWallGenerator.generate(config, createRng(seed), capacity);
      const item = {
        type: 'task',
        kind: 'numberWall',
        config,
        resolved: cells.map((c) => ({ ...c, value: c.role === 'solution' ? null : c.value })),
      } as TaskItem;
      const solved = solveTask(item);
      for (const cell of cells)
        expect(solved.find((c) => c.slot === cell.slot)?.value).toBe(cell.value);
    }
  });
  it('erzeugt bei ausgewählter 7er-Reihe Divisionen durch 7', () => {
    const cells = operationsGenerator.generate(
      { range: { min: 1, max: 100 }, taskType: 'result', operations: ['div'], timesTables: [7] },
      createRng(0),
      capacity,
    );
    expect(cells.filter((c) => c.slot.endsWith('.second')).every((c) => c.value === 7)).toBe(true);
    expect(
      new Set(cells.filter((c) => c.slot.endsWith('.result')).map((c) => c.value)).size,
    ).toBeGreaterThan(1);
  });
});
