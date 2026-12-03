import { describe, expect, it } from 'vitest';
import type { Cell } from '@abgen/model';
import { createRng } from '../rng.js';
import {
  discoveryPacketGenerator,
  discoveryRule,
  packetSize,
  type DiscoveryPacketConfig,
} from './discoveryPacket.js';

const config = (patch: Partial<DiscoveryPacketConfig> = {}): DiscoveryPacketConfig => ({
  range: { min: 0, max: 20 },
  taskType: 'fill',
  operation: 'add',
  ...patch,
});
const generate = (
  patch: Partial<DiscoveryPacketConfig> = {},
  seed = 's',
  width = 170,
  height = 62,
) => discoveryPacketGenerator.generate(config(patch), createRng(seed), { width, height });

type Task = { a: number; b: number; result: number; op: string };
function packets(cells: Cell[]): Task[][] {
  const value = (slot: string) => cells.find((cell) => cell.slot === slot)?.value;
  const result: Task[][] = [];
  for (let i = 0; value(`p${i}.t0.a`) !== undefined; i += 1) {
    const tasks: Task[] = [];
    for (let k = 0; value(`p${i}.t${k}.a`) !== undefined; k += 1) {
      tasks.push({
        a: Number(value(`p${i}.t${k}.a`)),
        b: Number(value(`p${i}.t${k}.b`)),
        result: Number(value(`p${i}.t${k}.result`)),
        op: String(value(`p${i}.t${k}.op`)),
      });
    }
    result.push(tasks);
  }
  return result;
}

describe('Entdeckerpäckchen', () => {
  it('nebeneinander so viele Päckchen, wie passen; je fünf Aufgaben', () => {
    const size = packetSize(2);
    const all = packets(generate({ writingLines: 2 }, 's', size.width * 3, size.height));
    expect(all).toHaveLength(3);
    for (const tasks of all) expect(tasks).toHaveLength(5);
  });

  it('folgt einer Regel: beide Zahlen ändern sich gleichmäßig, Ergebnisse stimmen', () => {
    for (const seed of ['a', 'b', 'c', 'd', 'e', 'f']) {
      for (const operation of ['add', 'sub'] as const) {
        for (const tasks of packets(generate({ operation, range: { min: 0, max: 100 } }, seed))) {
          const da = tasks[1]!.a - tasks[0]!.a;
          const db = tasks[1]!.b - tasks[0]!.b;
          expect(da !== 0 || db !== 0).toBe(true);
          tasks.forEach((task, k) => {
            expect(task.a).toBe(tasks[0]!.a + k * da);
            expect(task.b).toBe(tasks[0]!.b + k * db);
            expect(task.result).toBe(operation === 'add' ? task.a + task.b : task.a - task.b);
            expect(task.result).toBeGreaterThanOrEqual(0);
            expect(Math.max(task.a, task.b, task.result)).toBeLessThanOrEqual(100);
          });
        }
      }
    }
  });

  it('Musterbruch: genau eine der Aufgaben 3–5 weicht ab und ist als Lösung vermerkt', () => {
    for (const seed of ['a', 'b', 'c', 'd']) {
      const cells = generate({ breakPattern: true }, seed);
      const breaks = cells.filter((cell) => /^p\d+\.break$/u.test(cell.slot));
      expect(breaks.length).toBeGreaterThan(0);
      packets(cells).forEach((tasks, i) => {
        const broken = Number(breaks.find((cell) => cell.slot === `p${i}.break`)!.value);
        expect([2, 3, 4]).toContain(broken);
        const da = tasks[1]!.a - tasks[0]!.a;
        const db = tasks[1]!.b - tasks[0]!.b;
        tasks.forEach((task, k) => {
          const fits = task.a === tasks[0]!.a + k * da && task.b === tasks[0]!.b + k * db;
          expect(fits).toBe(k !== broken);
          expect(task.result).toBe(task.a + task.b);
        });
      });
      expect(breaks.every((cell) => cell.role === 'solution')).toBe(true);
    }
  });

  it('ohne Musterbruch keine Markierung', () => {
    expect(generate().some((cell) => cell.slot.endsWith('.break'))).toBe(false);
  });

  it('Regel als Satz für das Lösungsblatt', () => {
    expect(discoveryRule(1, -1, 'add')).toBe(
      'Die erste Zahl wird um 1 größer, die zweite um 1 kleiner. Das Ergebnis bleibt gleich.',
    );
    expect(discoveryRule(0, 10, 'sub')).toBe(
      'Die erste Zahl bleibt gleich, die zweite wird um 10 größer. Das Ergebnis wird um 10 kleiner.',
    );
    expect(discoveryRule(1, 1, 'add')).toBe(
      'Die erste Zahl wird um 1 größer, die zweite um 1 größer. Das Ergebnis wird um 2 größer.',
    );
    const rule = generate().find((cell) => cell.slot === 'p0.rule')!;
    expect(rule.role).toBe('solution');
    expect(String(rule.value)).toMatch(/^Die erste Zahl/u);
  });
});
