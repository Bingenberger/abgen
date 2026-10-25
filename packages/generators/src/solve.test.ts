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

describe('Lösungsrechner für Phase 6', () => {
  const item = (kind: string, cells: { slot: string; value: unknown; role?: string }[]) =>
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
      config: { range: { min: 0, max: 100 }, taskType: 'x' },
      generator: { version: `${kind}@1.0.0`, reseed: 0 },
      display: { cellWidth: 12, cellHeight: 8, placeholder: 'box' },
      resolved: cells.map((cell) => ({ role: 'given', ...cell })),
    }) as unknown as TaskItem;

  const find = (cells: Cell[], slot: string) => cells.find((cell) => cell.slot === slot)?.value;

  it('rechnet die Seiten eines Rechendreiecks aus', () => {
    const solved = solveTask(
      item('numberTriangle', [
        { slot: 'corner0', value: 3 },
        { slot: 'corner1', value: 5 },
        { slot: 'corner2', value: 4 },
        { slot: 'edge0', value: null, role: 'solution' },
        { slot: 'edge1', value: null, role: 'solution' },
        { slot: 'edge2', value: null, role: 'solution' },
      ]),
    );
    expect(find(solved, 'edge0')).toBe(8);
    expect(find(solved, 'edge1')).toBe(9);
    expect(find(solved, 'edge2')).toBe(7);
  });

  it('ergänzt eine Zahlenkette', () => {
    const solved = solveTask(
      item('numberChain', [
        { slot: 'n0', value: 3 },
        { slot: 'n1', value: null, role: 'solution' },
        { slot: 'n2', value: null, role: 'solution' },
        { slot: 'step', value: 4 },
      ]),
    );
    expect(find(solved, 'n1')).toBe(7);
    expect(find(solved, 'n2')).toBe(11);
  });

  it('folgt den Pfeilen eines Pfeilbilds', () => {
    const solved = solveTask(
      item('arrowChain', [
        { slot: 'n0', value: 10 },
        { slot: 'op0', value: '+5' },
        { slot: 'n1', value: null, role: 'solution' },
        { slot: 'op1', value: '−3' },
        { slot: 'n2', value: null, role: 'solution' },
      ]),
    );
    expect(find(solved, 'n1')).toBe(15);
    expect(find(solved, 'n2')).toBe(12);
  });

  it('füllt die Rechentabelle', () => {
    const solved = solveTask(
      item('arithmeticTable', [
        { slot: 'operator', value: '·' },
        { slot: 'h.r0', value: 3 },
        { slot: 'h.c0', value: 4 },
        { slot: 'c0_0', value: null, role: 'solution' },
      ]),
    );
    expect(find(solved, 'c0_0')).toBe(12);
  });

  it('setzt das Vergleichszeichen', () => {
    const solved = solveTask(
      item('comparison', [
        { slot: 'r0.left', value: 12 },
        { slot: 'r0.right', value: 21 },
        { slot: 'r0.sign', value: null, role: 'solution' },
        { slot: 'r1.left', value: 30 },
        { slot: 'r1.right', value: 30 },
        { slot: 'r1.sign', value: null, role: 'solution' },
      ]),
    );
    expect(find(solved, 'r0.sign')).toBe('<');
    expect(find(solved, 'r1.sign')).toBe('=');
  });

  it('lässt selbst eingetragene Zahlen stehen', () => {
    const solved = solveTask(
      item('numberChain', [
        { slot: 'n0', value: 3 },
        { slot: 'n1', value: 99 },
        { slot: 'step', value: 4 },
      ]),
    );
    expect(find(solved, 'n1')).toBe(99);
  });
});
