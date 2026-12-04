/**
 * `.ablatt` im Browser: dasselbe Format wie die Server-Fassung (ZIP mit `manifest.json`,
 * `document.json` und `assets/<sha256>`), dieselben Meldungen.
 */
import { fillTasks } from '@abgen/generators';
import {
  EXCHANGE_EXTENSION,
  EXCHANGE_VERSION,
  MAX_EXCHANGE_BYTES,
  parseIncomingDocument,
  type ExchangeManifest,
  type WorksheetDocument,
} from '@abgen/model';
import { unzipSync, zipSync } from 'fflate';
import { ApiError } from '../../api/types.js';
import { sha256, type AssetStore } from './assets.js';

const encode = (value: unknown) => new TextEncoder().encode(JSON.stringify(value, null, 2));

/** Kennung in `manifest.json`. */
export const HTML_GENERATOR = 'abgen/html';

/** Ein Blatt samt Bildern als `.ablatt`-Bytes. */
export async function packDocument(
  assets: AssetStore,
  title: string,
  body: WorksheetDocument,
): Promise<Uint8Array<ArrayBuffer>> {
  const manifest: ExchangeManifest = {
    format: 'ablatt',
    version: EXCHANGE_VERSION,
    title,
    createdAt: new Date().toISOString(),
    generator: HTML_GENERATOR,
  };
  const files: Record<string, Uint8Array> = {
    'manifest.json': encode(manifest),
    'document.json': encode(body),
  };
  for (const asset of Object.values(body.assets)) {
    const record = await assets.read(asset.hash);
    if (record) files[`assets/${asset.hash}`] = new Uint8Array(record.data);
  }
  return zipSync(files, { level: 6 }) as Uint8Array<ArrayBuffer>;
}

/** `.ablatt`-Bytes prüfen, Bilder übernehmen, Blatt zurückgeben (noch nicht gespeichert). */
export async function unpackDocument(
  assets: AssetStore,
  data: Uint8Array,
): Promise<WorksheetDocument> {
  if (data.byteLength > MAX_EXCHANGE_BYTES) {
    throw new ApiError(
      413,
      `Eine ${EXCHANGE_EXTENSION}-Datei darf höchstens ${Math.round(
        MAX_EXCHANGE_BYTES / 1024 / 1024,
      )} MB groß sein.`,
    );
  }
  let entries: Record<string, Uint8Array>;
  try {
    entries = unzipSync(data);
  } catch {
    throw new ApiError(415, `Das ist keine gültige ${EXCHANGE_EXTENSION}-Datei.`);
  }
  const documentEntry = entries['document.json'];
  if (!documentEntry) {
    throw new ApiError(422, 'In der Datei fehlt das Arbeitsblatt (document.json).');
  }
  let raw: unknown;
  try {
    raw = JSON.parse(new TextDecoder().decode(documentEntry));
  } catch {
    throw new ApiError(422, 'Arbeitsblatt nicht lesbar');
  }
  // Übungen, die nur Vorgaben haben (etwa von einer KI gebaut), hier erzeugen.
  const parsed = parseIncomingDocument(raw, fillTasks);
  if (!parsed.ok) throw new ApiError(422, 'Arbeitsblatt ist ungültig', parsed.problems);

  const document = parsed.document;
  for (const asset of Object.values(document.assets)) {
    const file = entries[`assets/${asset.hash}`];
    if (!file) continue;
    const copy = file.slice();
    if ((await sha256(copy)) !== asset.hash) {
      throw new ApiError(422, `Die Datei zu „${asset.meta.name}“ wurde unterwegs verändert.`);
    }
    await assets.keep(asset, copy.buffer);
  }
  return document;
}
