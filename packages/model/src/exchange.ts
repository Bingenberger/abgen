/**
 * Austauschformat `.ablatt` (Phase 4.4): ein ZIP mit `manifest.json`, `document.json` und
 * den Bilddateien unter `assets/<sha256>`. Server und HTML-Fassung schreiben und lesen es
 * gleich.
 */
import { z } from 'zod';
import { worksheetDocumentSchema, type WorksheetDocument } from './document.js';
import { textEffectSchema } from './text.js';
import { newId } from './common.js';
import { migrate } from './migrate.js';
import { safeParseDocument, type ParseResult } from './validate.js';

/** Dateiendung des Austauschformats (Arbeitsauftrag 4.4). */
export const EXCHANGE_EXTENSION = '.ablatt';
export const EXCHANGE_VERSION = 1;
/** Höchstgröße einer Importdatei. */
export const MAX_EXCHANGE_BYTES = 64 * 1024 * 1024;

export interface ExchangeManifest {
  format: 'ablatt';
  version: number;
  title: string;
  createdAt: string;
  /** Welche Anwendung die Datei geschrieben hat. */
  generator: string;
}

/** Dateiname des Downloads. */
export function exchangeFileName(title: string): string {
  const safe =
    title
      .normalize('NFC')
      .replaceAll(/[^\p{L}\p{N} _-]/gu, '')
      .trim()
      .replaceAll(/\s+/gu, '-')
      .slice(0, 60) || 'Arbeitsblatt';
  return `${safe}${EXCHANGE_EXTENSION}`;
}

/**
 * Ein von außen kommendes Dokument (API, Datei) auf den aktuellen Stand bringen und prüfen.
 * `prepare` läuft nach der Strukturprüfung (beim Einlesen: leere Übungen erzeugen).
 */
export function parseIncomingDocument(
  body: unknown,
  prepare?: (document: WorksheetDocument) => WorksheetDocument,
): ParseResult {
  return safeParseDocument(migrate(body).document, prepare);
}

/** Eingelesenes Blatt: neue ID, eigene Autorschaft, jetzt geändert. */
export function importedDocument(document: WorksheetDocument, authorId: string): WorksheetDocument {
  const now = new Date().toISOString();
  return {
    ...document,
    id: newId(),
    meta: { ...document.meta, authorId, updatedAt: now },
  };
}

/**
 * JSON-Schema von `document.json` (Eingabeform: Felder mit Vorgabe dürfen fehlen) – für die
 * Anleitung, mit der eine KI `.ablatt`-Dateien baut.
 */
export function documentJsonSchema(): Record<string, unknown> {
  return z.toJSONSchema(worksheetDocumentSchema, { io: 'input', unrepresentable: 'any' });
}

/** JSON-Schema der Text-Effekte (Silbenfarben, Lückentext …), je Effekt ein Eintrag. */
export function textEffectJsonSchemas(): Record<string, unknown>[] {
  const schema = z.toJSONSchema(textEffectSchema, { io: 'input', unrepresentable: 'any' });
  return (schema.oneOf ?? schema.anyOf ?? []) as Record<string, unknown>[];
}
