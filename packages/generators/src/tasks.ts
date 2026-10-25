import type { Cell, TaskItem, TaskKind, WorksheetDocument } from '@abgen/model';
import type { Capacity, Warning } from './contract.js';
import { registerGenerator, requireGenerator } from './registry.js';
import { seedFor } from './rng.js';
import { ImpossibleConfiguration } from './blocks.js';
import { operationsGenerator, ROW_HEIGHT_MM } from './generators/operations.js';
import { numberWallGenerator } from './generators/numberWall.js';
import { numberHouseGenerator } from './generators/numberHouse.js';

export * from './generators/operations.js';
export * from './generators/numberWall.js';
export * from './generators/numberHouse.js';

/** Alle Generatoren dieser Phase registrieren (Phase 3.3). */
export function registerBuiltInGenerators(): void {
  for (const generator of [operationsGenerator, numberWallGenerator, numberHouseGenerator]) {
    try {
      registerGenerator(generator);
    } catch {
      // Schon registriert – beim erneuten Laden eines Moduls unkritisch.
    }
  }
}

registerBuiltInGenerators();

/** Aufgabenarten, für die es in dieser Phase einen Generator gibt. */
export const AVAILABLE_KINDS: TaskKind[] = ['operations', 'numberWall', 'numberHouse'];

export function hasGenerator(kind: TaskKind): boolean {
  return AVAILABLE_KINDS.includes(kind);
}

export interface GenerateOptions {
  /** 0 = gespeichertes Blatt, n = Variante n (Anhang A.6). */
  variantIndex?: number;
  /** Platz im Feld; ohne Angabe aus der Feldgröße. */
  capacity?: Capacity;
}

export interface GenerateResult {
  cells: Cell[];
  /** Hinweise aus `validate` sowie Abbrüche bei widersprüchlichen Angaben. */
  warnings: Warning[];
}

/**
 * Zellen eines Aufgabenfeldes erzeugen. Der Seed folgt Anhang A.6:
 * `hash(document.seed, item.id, generator.reseed, variantIndex)` – gleiches
 * Dokument ergibt also immer dasselbe Blatt.
 */
export function generateTask(
  document: WorksheetDocument,
  item: TaskItem,
  options: GenerateOptions = {},
): GenerateResult {
  const generator = requireGenerator(item.kind);
  const rng = seedFor({
    documentSeed: document.seed,
    itemId: item.id,
    reseed: item.generator.reseed,
    variantIndex: options.variantIndex ?? 0,
  });
  const capacity: Capacity = options.capacity ?? {
    width: item.width,
    height: item.height,
    ...(item.display.maxTasks !== undefined && typeof item.display.maxTasks === 'number'
      ? { maxTasks: item.display.maxTasks }
      : {}),
  };

  const warnings = generator.validate(item.config);
  if (warnings.some((warning) => warning.severity === 'error')) {
    return { cells: [], warnings };
  }

  try {
    return { cells: generator.generate(item.config, rng, capacity), warnings };
  } catch (error) {
    if (error instanceof ImpossibleConfiguration) {
      return {
        cells: [],
        warnings: [...warnings, { path: error.path, message: error.message, severity: 'error' }],
      };
    }
    throw error;
  }
}

/** Zeilenhöhe der Rechenpäckchen – auch für die Darstellung. */
export { ROW_HEIGHT_MM };

export * from './generators/wordSearch.js';
export * from './generators/letterCloud.js';
