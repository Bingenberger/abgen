import { newId } from '@abgen/model';
import type { FastifyPluginAsync } from 'fastify';
import { z } from 'zod';
import { currentUser } from './auth.js';
import { imageSize, isSupportedImage, svgIsSafe } from '../assets/images.js';
import { sha256 } from '../assets/store.js';
import type { Storage } from '../repositories/index.js';

/** Höchstgröße einer Bilddatei (Phase 2.4). */
export const MAX_IMAGE_BYTES = 8 * 1024 * 1024;

const licenseSchema = z.object({
  spdx: z.string().trim().min(1, { error: 'Bitte die Lizenz angeben.' }),
  author: z.string().trim().optional(),
  sourceUrl: z.string().trim().optional(),
  attributionRequired: z.union([z.boolean(), z.enum(['true', 'false'])]).default(false),
  attributionText: z.string().trim().optional(),
});

const fieldsSchema = z.object({
  name: z.string().trim().min(1, { error: 'Bitte einen Namen angeben.' }),
  tags: z.string().trim().optional(),
  license: licenseSchema,
});

export interface AssetRoutesOptions {
  storage: Storage;
}

/**
 * Assets: Upload mit Lizenzangaben (Rahmenbedingung 4) und Auslieferung über
 * den SHA-256 der Datei (Anhang A.8).
 */
export const assetRoutes =
  ({ storage }: AssetRoutesOptions): FastifyPluginAsync =>
  async (app) => {
    app.post('/api/assets', async (request, reply) => {
      const user = await currentUser(request, storage);
      if (!user) return reply.status(401).send({ error: 'Nicht angemeldet' });

      const upload = await request.file({ limits: { fileSize: MAX_IMAGE_BYTES } });
      if (!upload) {
        return reply.status(400).send({ error: 'Keine Datei empfangen' });
      }

      const data = await upload.toBuffer().catch(() => null);
      if (!data) {
        return reply.status(413).send({
          error: 'Datei zu groß',
          message: `Bilder dürfen höchstens ${Math.round(MAX_IMAGE_BYTES / 1024 / 1024)} MB groß sein.`,
        });
      }

      const mime = upload.mimetype;
      if (!isSupportedImage(mime)) {
        return reply.status(415).send({
          error: 'Format nicht unterstützt',
          message: 'Erlaubt sind PNG, JPG, SVG und WebP.',
        });
      }
      if (mime === 'image/svg+xml' && !svgIsSafe(data.toString('utf8'))) {
        return reply.status(415).send({
          error: 'SVG enthält Skripte',
          message: 'Bitte ein SVG ohne Skripte und eingebettete Inhalte verwenden.',
        });
      }

      const raw = {
        name: fieldValue(upload.fields, 'name') ?? upload.filename,
        tags: fieldValue(upload.fields, 'tags'),
        license: {
          spdx: fieldValue(upload.fields, 'license.spdx') ?? '',
          author: fieldValue(upload.fields, 'license.author'),
          sourceUrl: fieldValue(upload.fields, 'license.sourceUrl'),
          attributionRequired: fieldValue(upload.fields, 'license.attributionRequired') ?? 'false',
          attributionText: fieldValue(upload.fields, 'license.attributionText'),
        },
      };
      const parsed = fieldsSchema.safeParse(raw);
      if (!parsed.success) {
        return reply.status(400).send({
          error: 'Angaben unvollständig',
          problems: parsed.error.issues.map((issue) => ({
            path: issue.path.join('.'),
            message: issue.message,
          })),
        });
      }

      const hash = sha256(data);
      const existing = await storage.assets.findByHash(hash);
      if (existing) {
        // Gleiche Datei schon vorhanden: Eintrag wiederverwenden.
        return reply.status(200).send({ asset: existing });
      }

      await storage.files.write(hash, data);
      const size = imageSize(data, mime);
      const asset = await storage.assets.create({
        id: newId(),
        kind: 'image',
        mime,
        hash,
        meta: {
          name: parsed.data.name,
          tags: parsed.data.tags
            ? parsed.data.tags
                .split(',')
                .map((tag) => tag.trim())
                .filter(Boolean)
            : [],
          ...(size ? { widthPx: size.width, heightPx: size.height } : {}),
        },
        license: {
          spdx: parsed.data.license.spdx,
          ...(parsed.data.license.author ? { author: parsed.data.license.author } : {}),
          ...(parsed.data.license.sourceUrl ? { sourceUrl: parsed.data.license.sourceUrl } : {}),
          attributionRequired: parsed.data.license.attributionRequired === true,
          ...(parsed.data.license.attributionText
            ? { attributionText: parsed.data.license.attributionText }
            : {}),
        },
      });

      return reply.status(201).send({ asset });
    });

    app.get('/api/assets', async (request, reply) => {
      const user = await currentUser(request, storage);
      if (!user) return reply.status(401).send({ error: 'Nicht angemeldet' });
      return { assets: await storage.assets.list() };
    });

    /** Datei über ihren SHA-256 ausliefern. */
    app.get('/api/assets/:hash', async (request, reply) => {
      const params = z
        .object({ hash: z.string().regex(/^[0-9a-f]{64}$/) })
        .safeParse(request.params);
      if (!params.success) return reply.status(400).send({ error: 'Ungültige Adresse' });
      const asset = await storage.assets.findByHash(params.data.hash);
      const data = await storage.files.read(params.data.hash);
      if (!asset || !data) return reply.status(404).send({ error: 'Datei nicht gefunden' });
      return reply
        .header('Content-Type', asset.mime)
        .header('Cache-Control', 'public, max-age=31536000, immutable')
        .send(data);
    });
  };

function fieldValue(fields: Record<string, unknown>, key: string): string | undefined {
  const field = fields[key];
  if (!field) return undefined;
  const entry = Array.isArray(field) ? field[0] : field;
  if (entry && typeof entry === 'object' && 'value' in entry) {
    const value = (entry as { value: unknown }).value;
    return typeof value === 'string' ? value : undefined;
  }
  return undefined;
}
