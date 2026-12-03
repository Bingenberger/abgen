import type { BaseTaskConfig, Cell } from '@abgen/model';
import type { Capacity, TaskGenerator } from '../contract.js';
import { attempt, checkBaseConfig, fitCount } from '../blocks.js';
import type { Rng } from '../rng.js';

/**
 * Entdeckerpäckchen (Dezember 2026): fünf Aufgaben mit einer Regel, darunter
 * „Was fällt dir auf?“ mit Schreiblinien. Auf Wunsch bricht eine Aufgabe das Muster.
 */

export type DiscoveryPacketConfig = BaseTaskConfig & {
  operation?: 'add' | 'sub';
  breakPattern?: boolean;
  /** Schreiblinien unter dem Päckchen (0–3). */
  writingLines?: number;
  [key: string]: unknown;
};

const TASKS = 5;
const MINUS = '−';

/** Platz eines Päckchens in mm – muss zur Darstellung passen. */
export function packetSize(writingLines: number): { width: number; height: number } {
  const lines = Math.max(0, Math.min(3, writingLines));
  return { width: 54, height: 40 + (lines > 0 ? 7 + lines * 8 : 0) };
}

export function writingLinesOf(config: { writingLines?: unknown }): number {
  return typeof config.writingLines === 'number'
    ? Math.max(0, Math.min(3, Math.round(config.writingLines)))
    : 2;
}

function change(delta: number, which: string): string {
  if (delta === 0) return `${which} bleibt gleich`;
  return `${which} wird um ${Math.abs(delta)} ${delta > 0 ? 'größer' : 'kleiner'}`;
}

/** Die Regel des Päckchens als Satz für das Lösungsblatt. */
export function discoveryRule(da: number, db: number, operation: 'add' | 'sub'): string {
  const first = change(da, 'Die erste Zahl');
  // „wird“ steht schon bei der ersten Zahl, wenn sie sich ändert.
  const second =
    da !== 0 && db !== 0
      ? `die zweite um ${Math.abs(db)} ${db > 0 ? 'größer' : 'kleiner'}`
      : change(db, 'die zweite');
  const dr = operation === 'add' ? da + db : da - db;
  return `${first}, ${second}. ${change(dr, 'Das Ergebnis')}.`;
}

interface Task {
  a: number;
  b: number;
}

interface Packet {
  tasks: Task[];
  da: number;
  db: number;
  broken: number | null;
}

function valid(task: Task, operation: 'add' | 'sub', max: number): boolean {
  const result = operation === 'add' ? task.a + task.b : task.a - task.b;
  return (
    task.a >= 1 && task.b >= 1 && task.a <= max && task.b <= max && result >= 0 && result <= max
  );
}

function drawPacket(config: DiscoveryPacketConfig, rng: Rng): Packet | null {
  const operation = config.operation ?? 'add';
  const max = Math.max(10, config.range.max);
  const steps = max > 20 && rng.chance(0.4) ? [-10, 0, 10] : [-1, 0, 1];
  const da = rng.pick(steps);
  const db = rng.pick(steps);
  if (da === 0 && db === 0) return null;
  const a0 = rng.int(1, max);
  const b0 = rng.int(1, max);
  const tasks = Array.from({ length: TASKS }, (_, k) => ({ a: a0 + k * da, b: b0 + k * db }));
  if (!tasks.every((task) => valid(task, operation, max))) return null;

  let broken: number | null = null;
  if (config.breakPattern) {
    broken = rng.pick([2, 3, 4]);
    const shift = rng.pick([1, -1, 2]);
    const task = tasks[broken]!;
    const next = { a: task.a, b: task.b + shift };
    if (!valid(next, operation, max)) return null;
    tasks[broken] = next;
  }
  return { tasks, da, db, broken };
}

/**
 * Slots je Päckchen `p{i}`: `t{k}.a/op/b/result`, `break` (Nummer der
 * abweichenden Aufgabe, nur mit Musterbruch) und `rule` (Regel als Satz).
 */
export const discoveryPacketGenerator: TaskGenerator<DiscoveryPacketConfig> = {
  kind: 'discoveryPacket',
  version: '1.0.0',

  generate(config, rng, capacity: Capacity): Cell[] {
    const operation = config.operation ?? 'add';
    const size = packetSize(writingLinesOf(config));
    const cols = Math.max(1, Math.floor(capacity.width / size.width));
    const count =
      capacity.maxTasks !== undefined
        ? Math.max(1, capacity.maxTasks)
        : cols * fitCount(capacity, size.height);
    const cells: Cell[] = [];
    for (let i = 0; i < count; i += 1) {
      const packet = attempt(
        () => drawPacket(config, rng),
        'Mit diesem Zahlenraum lässt sich kein Entdeckerpäckchen bilden',
      );
      const p = `p${i}`;
      packet.tasks.forEach((task, k) => {
        cells.push(
          { slot: `${p}.t${k}.a`, value: task.a, role: 'given' },
          { slot: `${p}.t${k}.op`, value: operation === 'add' ? '+' : MINUS, role: 'given' },
          { slot: `${p}.t${k}.b`, value: task.b, role: 'given' },
          {
            slot: `${p}.t${k}.result`,
            value: operation === 'add' ? task.a + task.b : task.a - task.b,
            role: 'solution',
          },
        );
      });
      if (packet.broken !== null) {
        cells.push({ slot: `${p}.break`, value: packet.broken, role: 'solution' });
      }
      cells.push({
        slot: `${p}.rule`,
        value: discoveryRule(packet.da, packet.db, operation),
        role: 'solution',
      });
    }
    return cells;
  },

  validate(config) {
    return checkBaseConfig(config);
  },
};
