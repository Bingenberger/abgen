import { describe, expect, it } from 'vitest';
import { createDocument, newId, type TaskItem, type WorksheetDocument } from '@abgen/model';
import { generateTask, AVAILABLE_KINDS, hasGenerator } from './tasks.js';

const document_: WorksheetDocument = { ...createDocument({ seed: 48211, now: new Date(0) }) };

function taskItem(overrides: Partial<TaskItem> = {}): TaskItem {
  return {
    id: 'it-task',
    type: 'task',
    kind: 'numberWall',
    mode: 'generated',
    x: 0,
    y: 0,
    width: 60,
    height: 45,
    rotation: 0,
    locked: false,
    config: { range: { min: 0, max: 20 }, taskType: 'base', levels: 3, operation: 'add' },
    generator: { version: 'numberWall@1.0.0', reseed: 0 },
    resolved: [],
    display: {},
    ...overrides,
  } as TaskItem;
}

describe('Aufgaben erzeugen (3.1)', () => {
  it('kennt die Generatoren dieser Phase', () => {
    // Phase 3: drei Arten, Phase 6: vierzehn, Phase 8: vierzehn weitere.
    expect(AVAILABLE_KINDS).toHaveLength(41);
    expect(AVAILABLE_KINDS.slice(0, 3)).toEqual(['operations', 'numberWall', 'numberHouse']);
    expect(hasGenerator('numberWall')).toBe(true);
    expect(hasGenerator('clock')).toBe(true);
    expect(hasGenerator('magicSquare')).toBe(true);
    expect(hasGenerator('wordProblem')).toBe(true);
  });

  it('ist für dasselbe Dokument reproduzierbar', () => {
    const item = taskItem();
    const first = generateTask(document_, item);
    const second = generateTask(document_, item);
    expect(second.cells).toEqual(first.cells);
  });

  it('unterscheidet Felder, Reseeds und Varianten (Anhang A.6)', () => {
    const base = taskItem();
    const other = taskItem({ id: newId() });
    const reseeded = taskItem({ generator: { version: 'numberWall@1.0.0', reseed: 1 } });

    const cells = generateTask(document_, base).cells;
    expect(generateTask(document_, other).cells).not.toEqual(cells);
    expect(generateTask(document_, reseeded).cells).not.toEqual(cells);
    expect(generateTask(document_, base, { variantIndex: 1 }).cells).not.toEqual(cells);
    // Variante 0 ist das gespeicherte Blatt.
    expect(generateTask(document_, base, { variantIndex: 0 }).cells).toEqual(cells);
  });

  it('hängt am Dokument-Seed', () => {
    const item = taskItem();
    const other: WorksheetDocument = { ...document_, seed: 99 };
    expect(generateTask(other, item).cells).not.toEqual(generateTask(document_, item).cells);
  });

  it('liefert Snapshots für feste Seeds (Akzeptanz 3.4)', () => {
    const wall = generateTask(document_, taskItem()).cells;
    expect(wall.map((cell) => `${cell.slot}=${cell.value}/${cell.role}`)).toMatchInlineSnapshot(`
      [
        "r0c0=4/given",
        "r0c1=0/given",
        "r0c2=2/given",
        "r1c0=4/solution",
        "r1c1=2/solution",
        "r2c0=6/solution",
      ]
    `);

    const packet = generateTask(
      document_,
      taskItem({
        id: 'it-packet',
        kind: 'operations',
        config: { range: { min: 0, max: 20 }, taskType: 'result', operations: ['add'] },
        generator: { version: 'operations@1.0.0', reseed: 0 },
        display: { maxTasks: 3 },
      }),
    ).cells;
    expect(packet.map((cell) => `${cell.slot}=${cell.value}/${cell.role}`)).toMatchInlineSnapshot(`
      [
        "r0.first=3/given",
        "r0.operator=+/given",
        "r0.second=14/given",
        "r0.result=17/solution",
        "r1.first=3/given",
        "r1.operator=+/given",
        "r1.second=8/given",
        "r1.result=11/solution",
        "r2.first=4/given",
        "r2.operator=+/given",
        "r2.second=11/given",
        "r2.result=15/solution",
      ]
    `);

    const house = generateTask(
      document_,
      taskItem({
        id: 'it-house',
        kind: 'numberHouse',
        config: { range: { min: 6, max: 10 }, taskType: 'halves', floors: 3 },
        generator: { version: 'numberHouse@1.0.0', reseed: 0 },
      }),
    ).cells;
    expect(house.map((cell) => `${cell.slot}=${cell.value}/${cell.role}`)).toMatchInlineSnapshot(`
      [
        "roof=9/given",
        "f0.left=5/given",
        "f0.right=4/solution",
        "f1.left=7/given",
        "f1.right=2/solution",
        "f2.left=8/given",
        "f2.right=1/solution",
      ]
    `);
  });

  it('gibt bei widersprüchlicher Angabe Warnungen statt Zellen', () => {
    const result = generateTask(
      document_,
      taskItem({
        config: { range: { min: 5, max: 20 }, taskType: 'base', levels: 4, operation: 'add' },
      }),
    );
    expect(result.cells).toEqual([]);
    expect(result.warnings.some((warning) => warning.severity === 'error')).toBe(true);
  });

  it('bricht unerfüllbare Konfigurationen ab, statt zu hängen', () => {
    const started = Date.now();
    const result = generateTask(
      document_,
      taskItem({
        kind: 'operations',
        config: {
          range: { min: 95, max: 99 },
          taskType: 'result',
          operations: ['add'],
        },
        generator: { version: 'operations@1.0.0', reseed: 0 },
      }),
    );
    expect(result.cells).toEqual([]);
    expect(result.warnings.at(-1)?.severity).toBe('error');
    expect(Date.now() - started).toBeLessThan(5000);
  });

  it('leitet die Anzahl der Aufgaben aus der Feldhöhe ab', () => {
    const packet = generateTask(
      document_,
      taskItem({
        kind: 'operations',
        height: 24,
        config: { range: { min: 0, max: 20 }, taskType: 'result', operations: ['add'] },
        generator: { version: 'operations@1.0.0', reseed: 0 },
      }),
    );
    expect(new Set(packet.cells.map((cell) => cell.slot.split('.')[0])).size).toBe(3);
  });
});

describe('Platz für Aufgaben bei „Größe“', () => {
  it('zählt Zeilen in Rahmen ÷ Größe', () => {
    const item = taskItem({
      kind: 'calcLine',
      width: 340,
      height: 132,
      contentScale: 2,
      config: { range: { min: 0, max: 100 }, taskType: 'fill', strategy: 'stepwise' },
      generator: { version: 'calcLine@1.0.0', reseed: 0 },
    } as Partial<TaskItem>);
    const rows = new Set(
      generateTask(document_, item).cells.map((cell) => cell.slot.split('.')[0]),
    );
    // 132 mm ÷ 2 = 66 mm → drei Zeilen à 22 mm, nicht sechs.
    expect(rows.size).toBe(3);
  });
});
