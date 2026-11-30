import { upgradeDocument, type WorksheetDocument } from '@abgen/model';

/**
 * Gespeichertes Dokument (Datenbank, Revision, Vorlage, gemeinsamer Stand) auf
 * die aktuelle Schemaversion heben. Unlesbare Stände kommen unverändert zurück,
 * damit ein einzelnes defektes Dokument keine Liste blockiert.
 */
export function storedDocument(raw: unknown): WorksheetDocument {
  try {
    return upgradeDocument(raw) as WorksheetDocument;
  } catch {
    return raw as WorksheetDocument;
  }
}
