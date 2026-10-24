import type { TaskKind } from '@abgen/model';
import type { TaskGenerator } from './contract.js';

const registry = new Map<TaskKind, TaskGenerator>();

export function registerGenerator(generator: TaskGenerator): void {
  if (registry.has(generator.kind)) {
    throw new Error(`Für "${generator.kind}" ist bereits ein Generator registriert`);
  }
  registry.set(generator.kind, generator);
}

export function getGenerator(kind: TaskKind): TaskGenerator | undefined {
  return registry.get(kind);
}

export function requireGenerator(kind: TaskKind): TaskGenerator {
  const generator = registry.get(kind);
  if (!generator) {
    throw new Error(`Für "${kind}" gibt es noch keinen Generator`);
  }
  return generator;
}

export function registeredKinds(): TaskKind[] {
  return [...registry.keys()].sort();
}

/** Nur für Tests. */
export function clearGenerators(): void {
  registry.clear();
}
