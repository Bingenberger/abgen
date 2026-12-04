import { describe, expect, it } from 'vitest';
import {
  createDocument,
  documentFromStarter,
  exampleDocument,
  newId,
  parseDocument,
  type TaskItem,
  type WorksheetDocument,
} from '@abgen/model';
import { fillTasks, variantDocument, variantLabel } from './variants.js';

function withWall(): WorksheetDocument {
  const base = exampleDocument();
  const item: TaskItem = {
    id: newId(),
    type: 'task',
    kind: 'numberWall',
    mode: 'generated',
    x: 10,
    y: 10,
    width: 60,
    height: 45,
    rotation: 0,
    locked: false,
    config: { range: { min: 0, max: 20 }, taskType: 'base', levels: 3, operation: 'add' },
    generator: { version: 'numberWall@1.0.0', reseed: 0 },
    resolved: [],
    display: { cellWidth: 12, cellHeight: 8, placeholder: 'box' },
  };
  const page = { id: 'p-variant', items: [item], guides: [] };
  return { ...base, pages: [page] };
}

function values(document: WorksheetDocument): string {
  const item = document.pages[0]!.items[0] as TaskItem;
  return item.resolved.map((cell) => `${cell.slot}=${String(cell.value)}`).join(',');
}

describe('variantDocument', () => {
  it('lässt das Dokument ohne Variante unverändert', () => {
    const document = withWall();
    expect(variantDocument(document)).toBe(document);
    expect(variantDocument(document, { variantIndex: 0, jobSeed: 0 })).toBe(document);
  });

  it('erzeugt je Variante andere Zahlen, aber immer dieselben', () => {
    const document = withWall();
    const a = values(variantDocument(document, { variantIndex: 1 }));
    const b = values(variantDocument(document, { variantIndex: 2 }));
    expect(a).not.toBe('');
    expect(a).not.toBe(b);
    expect(values(variantDocument(document, { variantIndex: 1 }))).toBe(a);
  });

  it('würfelt mit einem Auftrags-Seed neu, ohne das Dokument zu ändern', () => {
    const document = withWall();
    const stable = variantDocument(document, { variantIndex: 1 });
    const rolled = variantDocument(document, { variantIndex: 1, jobSeed: 99 });
    expect(values(rolled)).not.toBe(values(stable));
    expect(values(document)).toBe('');
  });

  it('beschriftet die Varianten mit Buchstaben', () => {
    expect(variantLabel(0)).toBe('A');
    expect(variantLabel(1)).toBe('B');
    expect(variantLabel(25)).toBe('Z');
  });
});

describe('fillTasks', () => {
  it('füllt die Aufgaben einer Startvorlage', () => {
    const template = documentFromStarter('mathe-uebungsblatt', { seed: 11 });
    const document = fillTasks(template!);
    const tasks = document.pages[0]!.items.filter((item) => item.type === 'task') as TaskItem[];
    expect(tasks).toHaveLength(3);
    for (const task of tasks) expect(task.resolved.length).toBeGreaterThan(0);
    // Erst damit ist das Dokument speicherbar.
    expect(() => parseDocument(document)).not.toThrow();
  });
});

describe('fillTasks mit Vorgaben von außen', () => {
  it('bricht bei unbrauchbaren Vorgaben nicht ab; die Aufgabe bleibt leer', () => {
    const document = createDocument({ title: 'KI' });
    const broken = {
      id: 't1',
      x: 0,
      y: 0,
      width: 100,
      height: 40,
      rotation: 0,
      locked: false,
      type: 'task' as const,
      kind: 'operations' as const,
      mode: 'generated' as const,
      config: { range: { min: 0, max: 20 } },
      generator: { version: 'operations@1.0.0', reseed: 0 },
      resolved: [],
      display: {},
    };
    const filled = fillTasks({ ...document, pages: [{ ...document.pages[0]!, items: [broken] }] });
    expect((filled.pages[0]!.items[0] as { resolved: unknown[] }).resolved).toEqual([]);
  });
});
