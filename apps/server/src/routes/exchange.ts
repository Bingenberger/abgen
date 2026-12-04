import {
  EXCHANGE_EXTENSION,
  EXCHANGE_VERSION,
  importedDocument,
  MAX_EXCHANGE_BYTES,
  exchangeFileName,
  newId,
  parseIncomingDocument,
  type ExchangeManifest,
  type WorksheetDocument,
} from '@abgen/model';
import { fillTasks } from '@abgen/generators';
import type { FastifyPluginAsync } from 'fastify';
import { unzipSync, zipSync } from 'fflate';
import { z } from 'zod';
import { currentUser } from './auth.js';
import { sha256 } from '../assets/store.js';
import type { AssetRecord, Storage } from '../repositories/index.js';

const paramsSchema = z.object({ id: z.string().min(1) });

export interface ExchangeRoutesOptions {
  storage: Storage;
  version: string;
}

export { exchangeFileName, MAX_EXCHANGE_BYTES };

/**
 * Austausch zwischen Instanzen (Phase 4.4): ein ZIP mit `document.json`,
 * `manifest.json` und den Bilddateien unter `assets/<sha256>`.
 */
export const exchangeRoutes =
  ({ storage, version }: ExchangeRoutesOptions): FastifyPluginAsync =>
  async (app) => {
    app.get('/api/documents/:id/export', async (request, reply) => {
      const user = await currentUser(request, storage);
      if (!user) return reply.status(401).send({ error: 'Nicht angemeldet' });
      const params = paramsSchema.parse(request.params);
      const record = await storage.documents.get(user.id, params.id);
      if (!record) return reply.status(404).send({ error: 'Dokument nicht gefunden' });

      const files: Record<string, Uint8Array> = {};
      const manifest: ExchangeManifest = {
        format: 'ablatt',
        version: EXCHANGE_VERSION,
        title: record.title,
        createdAt: new Date().toISOString(),
        generator: `abgen/${version}`,
      };
      files['manifest.json'] = encode(manifest);
      files['document.json'] = encode(record.body);

      for (const asset of Object.values(record.body.assets)) {
        const data = await storage.files.read(asset.hash);
        if (data) files[`assets/${asset.hash}`] = new Uint8Array(data);
      }

      const zip = Buffer.from(zipSync(files, { level: 6 }));
      return reply
        .header('Content-Type', 'application/zip')
        .header('Content-Disposition', `attachment; filename="${exchangeFileName(record.title)}"`)
        .send(zip);
    });

    app.post('/api/documents/import', async (request, reply) => {
      const user = await currentUser(request, storage);
      if (!user) return reply.status(401).send({ error: 'Nicht angemeldet' });

      const upload = await request.file({ limits: { fileSize: MAX_EXCHANGE_BYTES } });
      if (!upload) return reply.status(400).send({ error: 'Keine Datei empfangen' });
      const data = await upload.toBuffer().catch(() => null);
      if (!data) {
        return reply.status(413).send({
          error: 'Datei zu groß',
          message: `Eine ${EXCHANGE_EXTENSION}-Datei darf höchstens ${Math.round(
            MAX_EXCHANGE_BYTES / 1024 / 1024,
          )} MB groß sein.`,
        });
      }

      let entries: Record<string, Uint8Array>;
      try {
        entries = unzipSync(new Uint8Array(data));
      } catch {
        return reply.status(415).send({
          error: 'Datei nicht lesbar',
          message: `Das ist keine gültige ${EXCHANGE_EXTENSION}-Datei.`,
        });
      }

      const documentEntry = entries['document.json'];
      if (!documentEntry) {
        return reply.status(422).send({
          error: 'Datei unvollständig',
          message: 'In der Datei fehlt das Arbeitsblatt (document.json).',
        });
      }

      let raw: unknown;
      try {
        raw = JSON.parse(new TextDecoder().decode(documentEntry));
      } catch {
        return reply.status(422).send({ error: 'Arbeitsblatt nicht lesbar' });
      }

      // Übungen, die nur Vorgaben haben (etwa von einer KI gebaut), hier erzeugen.
      const parsed = parseIncomingDocument(raw, fillTasks);
      if (!parsed.ok) {
        return reply
          .status(422)
          .send({ error: 'Arbeitsblatt ist ungültig', problems: parsed.problems });
      }

      // Bilder übernehmen; vorhandene Dateien bleiben, da der SHA-256 sie bestimmt.
      const document = parsed.document;
      for (const asset of Object.values(document.assets)) {
        const file = entries[`assets/${asset.hash}`];
        if (!file) continue;
        const buffer = Buffer.from(file);
        if (sha256(buffer) !== asset.hash) {
          return reply.status(422).send({
            error: 'Bilddatei passt nicht',
            message: `Die Datei zu „${asset.meta.name}“ wurde unterwegs verändert.`,
          });
        }
        if (!(await storage.files.exists(asset.hash))) {
          await storage.files.write(asset.hash, buffer);
        }
        if (!(await storage.assets.findByHash(asset.hash))) {
          await storage.assets.create(assetRecord(asset));
        }
      }

      const record = await storage.documents.create(user.id, importedDocument(document, user.id));
      return reply.status(201).send({
        id: record.id,
        title: record.title,
        revision: record.revision,
      });
    });
  };

function encode(value: unknown): Uint8Array {
  return new TextEncoder().encode(JSON.stringify(value, null, 2));
}

function assetRecord(asset: WorksheetDocument['assets'][string]): Omit<AssetRecord, 'createdAt'> {
  return {
    id: newId(),
    kind: asset.kind,
    mime: asset.mime,
    hash: asset.hash,
    meta: {
      name: asset.meta.name,
      tags: asset.meta.tags,
      ...(asset.meta.widthPx === undefined ? {} : { widthPx: asset.meta.widthPx }),
      ...(asset.meta.heightPx === undefined ? {} : { heightPx: asset.meta.heightPx }),
      ...(asset.meta.durationMs === undefined ? {} : { durationMs: asset.meta.durationMs }),
    },
    license: {
      spdx: asset.license.spdx,
      attributionRequired: asset.license.attributionRequired,
      ...(asset.license.author === undefined ? {} : { author: asset.license.author }),
      ...(asset.license.sourceUrl === undefined ? {} : { sourceUrl: asset.license.sourceUrl }),
      ...(asset.license.attributionText === undefined
        ? {}
        : { attributionText: asset.license.attributionText }),
    },
  };
}

/** Importierte Blätter bekommen eine neue Kennung und die eigene Urheberschaft. */
