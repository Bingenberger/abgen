import type { Cell, TaskConfig, TaskKind } from '@abgen/model';
import type { Rng } from './rng.js';

/** Platz, der dem Aufgabenfeld zur Verfügung steht (aus Feldgröße und Darstellung). */
export interface Capacity {
  /** Verfügbare Breite in mm. */
  width: number;
  /** Verfügbare Höhe in mm. */
  height: number;
  /** Höchstzahl erzeugbarer Teilaufgaben, falls das Format sie ableiten kann. */
  maxTasks?: number;
}

export interface Warning {
  /** Pfad in der Konfiguration, z. B. `range.max`. */
  path: string;
  message: string;
  severity: 'hint' | 'warning' | 'error';
}

/**
 * Generator-Vertrag (Anhang A.6): `generate` ist rein und muss bei gleichem
 * Seed dasselbe Ergebnis liefern.
 */
export interface TaskGenerator<C extends TaskConfig = TaskConfig> {
  kind: TaskKind;
  /** Semantische Version, wird als `kind@version` im Dokument gespeichert. */
  version: string;
  generate(config: C, rng: Rng, capacity: Capacity): Cell[];
  validate(config: C): Warning[];
}

/** `generator.version`-String eines Generators. */
export function generatorVersion(generator: TaskGenerator): string {
  return `${generator.kind}@${generator.version}`;
}
