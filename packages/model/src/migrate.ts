import { CURRENT_SCHEMA_VERSION } from './document.js';
import { migrateLineatureText } from './migrateLineature.js';
import { migrateDigital } from './migrateDigital.js';
import { migrateLevels } from './migrateLevels.js';

export interface MigrationResult {
  document: unknown;
  /** Durchlaufene Schritte, z. B. ["1→2"]. */
  steps: string[];
}

export type Migration = (doc: Record<string, unknown>) => Record<string, unknown>;

/**
 * Schrittweise Migrationen: `MIGRATIONS[n]` führt von Version `n` auf `n + 1`.
 * Neue Schemaversionen werden hier angehängt, nie rückwirkend geändert.
 */
export const MIGRATIONS: Record<number, Migration> = {
  /** 1→2: Lineatur ohne Text; Text darauf wird ein eigenes Textfeld. */
  1: migrateLineatureText,
  /** 2→3: ohne digitales Arbeitsblatt (Vorlesen, Link, digitale Angaben). */
  2: migrateDigital,
  /** 3→4: Lerngruppen (`levels`) statt Niveau (`differentiation`). */
  3: migrateLevels,
};

/** Gelesenes Dokument (Datenbank, Datei, gemeinsamer Stand) auf die aktuelle Version heben. */
export function upgradeDocument(raw: unknown): unknown {
  return migrate(raw).document;
}

export class MigrationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'MigrationError';
  }
}

function readVersion(doc: unknown): number {
  if (typeof doc !== 'object' || doc === null || Array.isArray(doc)) {
    throw new MigrationError('Dokument muss ein Objekt sein');
  }
  const version = (doc as Record<string, unknown>).schemaVersion;
  if (version === undefined) {
    // Dokumente vor Einführung des Feldes gelten als Version 1.
    return 1;
  }
  if (typeof version !== 'number' || !Number.isInteger(version) || version < 1) {
    throw new MigrationError(`Ungültige schemaVersion: ${String(version)}`);
  }
  return version;
}

/**
 * Hebt ein Dokument auf {@link CURRENT_SCHEMA_VERSION}. Ist es bereits aktuell,
 * wird es unverändert zurückgegeben (No-op).
 */
export function migrate(doc: unknown): MigrationResult {
  const version = readVersion(doc);
  if (version > CURRENT_SCHEMA_VERSION) {
    throw new MigrationError(
      `Dokument hat schemaVersion ${version}, diese Version kennt nur ${CURRENT_SCHEMA_VERSION}. Bitte die Anwendung aktualisieren.`,
    );
  }
  let current = doc as Record<string, unknown>;
  const steps: string[] = [];
  if (current.schemaVersion === undefined) {
    // Fehlende Angabe ergänzen, damit das Ergebnis dem Schema entspricht.
    current = { ...current, schemaVersion: version };
  }
  for (let v = version; v < CURRENT_SCHEMA_VERSION; v += 1) {
    const step = MIGRATIONS[v];
    if (!step) {
      throw new MigrationError(`Keine Migration von Version ${v} auf ${v + 1} vorhanden`);
    }
    current = { ...step(current), schemaVersion: v + 1 };
    steps.push(`${v}→${v + 1}`);
  }
  return { document: current, steps };
}
