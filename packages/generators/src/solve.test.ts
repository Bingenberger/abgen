import { describe, expect, it } from 'vitest';
import type { Cell, TaskItem } from '@abgen/model';
import { solveTask } from './solve.js';

const item = (
  kind: TaskItem['kind'],
  resolved: Cell[],
  operation: 'add' | 'mul' = 'add',
): TaskItem =>
  ({
    id: 'it-1',
    type: 'task',
    kind,
    mode: 'manual',
    x: 0,
    y: 0,
    width: 60,
    height: 40,
    rotation: 0,
    locked: false,
    config:
      kind === 'numberWall'
        ? { range: { min: 0, max: 100 }, taskType: 'base', levels: 3, operation }
        : { range: { min: 0, max: 100 }, taskType: 'result' },
    generator: { version: `${kind}@1.0.0`, reseed: 0 },
    resolved,
    display: {},
  }) as TaskItem;

const value = (cells: Cell[], slot: string) => cells.find((cell) => cell.slot === slot)?.value;

describe('Lösungen im manuellen Modus (3.2)', () => {
  it('rechnet das Ergebnis eines Rechenpäckchens aus', () => {
    const cells = solveTask(
      item('operations', [
        { slot: 'r0.first', value: 7, role: 'given' },
        { slot: 'r0.operator', value: '+', role: 'given' },
        { slot: 'r0.second', value: 5, role: 'given' },
        { slot: 'r0.result', value: null, role: 'solution' },
      ]),
    );
    expect(value(cells, 'r0.result')).toBe(12);
  });

  it('rechnet einen fehlenden Operanden aus', () => {
    const cells = solveTask(
      item('operations', [
        { slot: 'r0.first', value: 7, role: 'given' },
        { slot: 'r0.operator', value: '+', role: 'given' },
        { slot: 'r0.second', value: null, role: 'solution' },
        { slot: 'r0.result', value: 12, role: 'given' },
      ]),
    );
    expect(value(cells, 'r0.second')).toBe(5);
  });

  it('rechnet beim Minus in beide Richtungen', () => {
    const minus = (cells: Cell[]) => solveTask(item('operations', cells));
    expect(
      value(
        minus([
          { slot: 'r0.first', value: 12, role: 'given' },
          { slot: 'r0.operator', value: '−', role: 'given' },
          { slot: 'r0.second', value: null, role: 'solution' },
          { slot: 'r0.result', value: 5, role: 'given' },
        ]),
        'r0.second',
      ),
    ).toBe(7);
    expect(
      value(
        minus([
          { slot: 'r0.first', value: null, role: 'solution' },
          { slot: 'r0.operator', value: '−', role: 'given' },
          { slot: 'r0.second', value: 7, role: 'given' },
          { slot: 'r0.result', value: 5, role: 'given' },
        ]),
        'r0.first',
      ),
    ).toBe(12);
  });

  it('füllt eine Zahlenmauer von unten nach oben', () => {
    const cells = solveTask(
      item('numberWall', [
        { slot: 'r0c0', value: 3, role: 'given' },
        { slot: 'r0c1', value: 5, role: 'given' },
        { slot: 'r0c2', value: 4, role: 'given' },
        { slot: 'r1c0', value: null, role: 'solution' },
        { slot: 'r1c1', value: null, role: 'solution' },
        { slot: 'r2c0', value: null, role: 'solution' },
      ]),
    );
    expect([value(cells, 'r1c0'), value(cells, 'r1c1'), value(cells, 'r2c0')]).toEqual([8, 9, 17]);
  });

  it('füllt eine Zahlenmauer auch von oben nach unten', () => {
    const cells = solveTask(
      item('numberWall', [
        { slot: 'r0c0', value: 3, role: 'given' },
        { slot: 'r0c1', value: null, role: 'solution' },
        { slot: 'r1c0', value: 8, role: 'given' },
      ]),
    );
    expect(value(cells, 'r0c1')).toBe(5);
  });

  it('rechnet die Zerlegungen im Zahlenhaus', () => {
    const cells = solveTask(
      item('numberHouse', [
        { slot: 'roof', value: 8, role: 'given' },
        { slot: 'f0.left', value: 3, role: 'given' },
        { slot: 'f0.right', value: null, role: 'solution' },
        { slot: 'f1.left', value: null, role: 'solution' },
        { slot: 'f1.right', value: 2, role: 'given' },
      ]),
    );
    expect(value(cells, 'f0.right')).toBe(5);
    expect(value(cells, 'f1.left')).toBe(6);
  });

  it('ergänzt das Dach aus einer Zerlegung', () => {
    const cells = solveTask(
      item('numberHouse', [
        { slot: 'roof', value: null, role: 'solution' },
        { slot: 'f0.left', value: 3, role: 'given' },
        { slot: 'f0.right', value: 5, role: 'given' },
      ]),
    );
    expect(value(cells, 'roof')).toBe(8);
  });

  it('lässt eingetragene Zahlen stehen', () => {
    const cells = solveTask(
      item('operations', [
        { slot: 'r0.first', value: 7, role: 'given' },
        { slot: 'r0.operator', value: '+', role: 'given' },
        { slot: 'r0.second', value: 5, role: 'given' },
        { slot: 'r0.result', value: 99, role: 'given' },
      ]),
    );
    expect(value(cells, 'r0.result')).toBe(99);
  });

  it('ergänzt nichts, wenn zu wenig bekannt ist', () => {
    const cells = solveTask(
      item('numberWall', [
        { slot: 'r0c0', value: null, role: 'solution' },
        { slot: 'r0c1', value: null, role: 'solution' },
        { slot: 'r1c0', value: null, role: 'solution' },
      ]),
    );
    expect(cells.every((cell) => cell.value === null)).toBe(true);
  });
});
