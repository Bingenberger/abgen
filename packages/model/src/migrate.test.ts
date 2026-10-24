import { describe, expect, it } from 'vitest';
import { migrate, MigrationError, MIGRATIONS } from './migrate.js';
import { CURRENT_SCHEMA_VERSION } from './document.js';
import { EXAMPLE_DOCUMENT_JSON } from './example.js';
import { parseDocument } from './validate.js';

describe('migrate', () => {
  it('ist für die aktuelle Version ein No-op', () => {
    const input = structuredClone(EXAMPLE_DOCUMENT_JSON);
    const { document, steps } = migrate(input);
    expect(steps).toEqual([]);
    expect(document).toStrictEqual(input);
    expect(() => parseDocument(document)).not.toThrow();
  });

  it('ergänzt eine fehlende schemaVersion', () => {
    const input = structuredClone(EXAMPLE_DOCUMENT_JSON) as Record<string, unknown>;
    delete input.schemaVersion;
    const { document } = migrate(input);
    expect((document as Record<string, unknown>).schemaVersion).toBe(1);
  });

  it('lehnt neuere Dokumente mit verständlichem Hinweis ab', () => {
    expect(() => migrate({ schemaVersion: CURRENT_SCHEMA_VERSION + 1 })).toThrow(MigrationError);
    expect(() => migrate({ schemaVersion: 99 })).toThrow(/Bitte die Anwendung aktualisieren/);
  });

  it('lehnt unsinnige Angaben ab', () => {
    expect(() => migrate('kein Dokument')).toThrow(/muss ein Objekt sein/);
    expect(() => migrate({ schemaVersion: 0 })).toThrow(/Ungültige schemaVersion/);
  });

  it('hat für jede Version unterhalb der aktuellen einen Schritt', () => {
    for (let v = 1; v < CURRENT_SCHEMA_VERSION; v += 1) {
      expect(MIGRATIONS[v], `Migration ${v}→${v + 1}`).toBeTypeOf('function');
    }
  });
});
