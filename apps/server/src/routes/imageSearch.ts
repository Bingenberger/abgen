import { readFile } from 'node:fs/promises';
import { newId } from '@abgen/model';
import type { FastifyPluginAsync } from 'fastify';
import { z } from 'zod';
import { currentUser } from './auth.js';
import { sha256 } from '../assets/store.js';
import type { Config } from '../config.js';
import type { Storage } from '../repositories/index.js';
import {
  fetchImage as fetchSourceImage,
  imageSize,
  SERVER_USER_AGENT,
  svgIsSafe,
  IMAGE_SOURCES,
  searchImages,
  SourceError,
  trustedImageUrl,
  type ImageSource,
  type SourceConfig,
} from '@abgen/images';

/** Bild einer Sammlung als Node-Buffer (für Antworten und das Bildlager). */
async function fetchImage(
  url: string,
  config: SourceConfig,
): Promise<{ data: Buffer; mime: string }> {
  const image = await fetchSourceImage(url, config);
  return {
    data: Buffer.from(image.data.buffer, image.data.byteOffset, image.data.byteLength),
    mime: image.mime,
  };
}

export interface ImageSearchRoutesOptions {
  storage: Storage;
  config: Config;
}

const searchSchema = z.object({
  source: z.enum(IMAGE_SOURCES),
  q: z.string().max(200).default(''),
  page: z.coerce.number().int().min(1).max(50).default(1),
});

const firstSchema = z.object({
  words: z.array(z.string().trim().min(1).max(60)).min(1).max(40),
  sources: z
    .array(z.enum(['bildwort', 'arasaac']))
    .min(1)
    .max(2)
    .default(['bildwort', 'arasaac']),
});

/** Gleichzeitige Anfragen an die Sammlungen bei „erstes Bild je Wort“. */
const FIRST_PARALLEL = 4;

const importSchema = z.object({
  source: z.enum(IMAGE_SOURCES),
  id: z.string().min(1).max(200),
  title: z.string().max(200).default(''),
  url: z.string().max(2000),
  revision: z.string().max(200).optional(),
});

/** Gültige Galerie-Adresse (nur Ursprung, http/https) oder leer. */
function galleryOrigin(value: string): string {
  try {
    const url = new URL(value.trim());
    return ['http:', 'https:'].includes(url.protocol) && url.pathname === '/' ? url.origin : '';
  } catch {
    return '';
  }
}

/** Lizenzangaben, wie das Bildlager sie speichert. */
interface StoredLicense {
  spdx: string;
  author?: string;
  sourceUrl?: string;
  attributionRequired: boolean;
  attributionText?: string;
}

/**
 * Lizenz eines übernommenen Bildes – vom Server aus der Quelle bestimmt, nie aus
 * Angaben des Browsers.
 */
function licenseFor(source: ImageSource, id: string, origin: string): StoredLicense {
  if (source === 'arasaac') {
    return {
      spdx: 'CC-BY-NC-SA-4.0',
      author: 'Sergio Palao (ARASAAC)',
      sourceUrl: `https://arasaac.org/pictograms/de/${encodeURIComponent(id)}`,
      attributionRequired: true,
      attributionText: 'Piktogramm: Sergio Palao · ARASAAC (arasaac.org) · CC BY-NC-SA 4.0',
    };
  }
  if (source === 'bildwort') {
    return {
      spdx: 'CC-BY-4.0',
      author: 'symbole.urff.app',
      sourceUrl: `https://symbole.urff.app/api/v1/symbols/${encodeURIComponent(id)}`,
      attributionRequired: true,
      attributionText: 'symbole.urff.app · CC BY 4.0',
    };
  }
  return { spdx: 'CC0-1.0', attributionRequired: false, sourceUrl: `${origin}/` };
}

/** Bildsuche in ARASAAC, BildWort und der Schulgalerie; Übernahme ins Bildlager. */
export const imageSearchRoutes =
  ({ storage, config }: ImageSearchRoutesOptions): FastifyPluginAsync =>
  async (app) => {
    const sourceConfig = async (): Promise<SourceConfig> => {
      let galleryToken = '';
      if (config.GALLERY_TOKEN_FILE) {
        galleryToken = (await readFile(config.GALLERY_TOKEN_FILE, 'utf8').catch(() => '')).trim();
      }
      return {
        galleryOrigin: galleryOrigin(config.GALLERY_ORIGIN),
        userAgent: SERVER_USER_AGENT,
        ...(galleryToken ? { galleryToken } : {}),
      };
    };

    app.get('/api/images/search', async (request, reply) => {
      const user = await currentUser(request, storage);
      if (!user) return reply.status(401).send({ error: 'Nicht angemeldet' });
      const query = searchSchema.safeParse(request.query);
      if (!query.success) return reply.status(400).send({ error: 'Ungültige Suche' });
      try {
        return await searchImages(
          query.data.source,
          query.data.q,
          query.data.page,
          await sourceConfig(),
        );
      } catch (error) {
        if (error instanceof SourceError) {
          return reply.status(error.status).send({ error: error.message });
        }
        throw error;
      }
    });

    // Wortlisten-Werkstatt: je Wort der erste Treffer, Quellen der Reihe nach. Eine gestörte
    // Sammlung zählt als „kein Treffer“, damit die übrigen Wörter trotzdem Bilder bekommen.
    app.post('/api/images/first', async (request, reply) => {
      const user = await currentUser(request, storage);
      if (!user) return reply.status(401).send({ error: 'Nicht angemeldet' });
      const body = firstSchema.safeParse(request.body ?? {});
      if (!body.success) return reply.status(400).send({ error: 'Ungültige Angaben' });
      const setup = await sourceConfig();
      const { words, sources } = body.data;
      const lookup = async (word: string) => {
        for (const source of sources) {
          try {
            const image = (await searchImages(source, word, 1, setup)).items[0];
            if (image) return { word, source, image };
          } catch {
            // nächste Quelle
          }
        }
        return { word, source: null, image: null };
      };
      const items: Awaited<ReturnType<typeof lookup>>[] = new Array(words.length);
      let next = 0;
      const worker = async () => {
        while (next < words.length) {
          const index = next++;
          items[index] = await lookup(words[index]!);
        }
      };
      await Promise.all(Array.from({ length: Math.min(FIRST_PARALLEL, words.length) }, worker));
      return { items };
    });

    // Vorschaubilder über den eigenen Server: Der Browser spricht keine fremden Dienste an.
    app.get('/api/images/preview', async (request, reply) => {
      const user = await currentUser(request, storage);
      if (!user) return reply.status(401).send({ error: 'Nicht angemeldet' });
      const query = z
        .object({ source: z.enum(IMAGE_SOURCES), url: z.string().max(2000) })
        .safeParse(request.query);
      if (!query.success) return reply.status(400).send({ error: 'Ungültige Angaben' });
      const setup = await sourceConfig();
      if (!trustedImageUrl(query.data.source, query.data.url, setup)) {
        return reply.status(400).send({ error: 'Diese Bildadresse gehört nicht zur Sammlung.' });
      }
      try {
        const image = await fetchImage(query.data.url, setup);
        return (
          reply
            .header('Content-Type', image.mime)
            .header('Cache-Control', 'private, max-age=86400')
            .header('X-Content-Type-Options', 'nosniff')
            // Ein direkt geöffnetes SVG darf nichts ausführen.
            .header(
              'Content-Security-Policy',
              "default-src 'none'; style-src 'unsafe-inline'; sandbox",
            )
            .send(image.data)
        );
      } catch (error) {
        if (error instanceof SourceError) {
          return reply.status(error.status).send({ error: error.message });
        }
        throw error;
      }
    });

    app.post('/api/images/import', async (request, reply) => {
      const user = await currentUser(request, storage);
      if (!user) return reply.status(401).send({ error: 'Nicht angemeldet' });
      const body = importSchema.safeParse(request.body ?? {});
      if (!body.success) return reply.status(400).send({ error: 'Ungültige Angaben' });
      const setup = await sourceConfig();
      const { source, id, url } = body.data;
      if (!trustedImageUrl(source, url, setup)) {
        return reply.status(400).send({ error: 'Diese Bildadresse gehört nicht zur Sammlung.' });
      }

      let image: { data: Buffer; mime: string };
      try {
        image = await fetchImage(url, setup);
      } catch (error) {
        if (error instanceof SourceError) {
          return reply.status(error.status).send({ error: error.message });
        }
        throw error;
      }
      if (image.mime === 'image/svg+xml' && !svgIsSafe(image.data.toString('utf8'))) {
        return reply.status(400).send({ error: 'Dieses Bild lässt sich nicht übernehmen.' });
      }

      const hash = sha256(image.data);
      const existing = await storage.assets.findByHash(hash);
      if (existing) return reply.status(200).send({ asset: existing });

      await storage.files.write(hash, image.data);
      const size = imageSize(image.data, image.mime);
      const asset = await storage.assets.create({
        id: newId(),
        kind: 'image',
        mime: image.mime,
        hash,
        meta: {
          name: body.data.title.trim().slice(0, 100) || id,
          // Herkunft und Fassung merken (BildWort-Symbole werden überarbeitet).
          tags: [
            source,
            `${source}:${id}`,
            ...(body.data.revision ? [`fassung:${body.data.revision}`] : []),
          ],
          ...(size ? { widthPx: size.width, heightPx: size.height } : {}),
        },
        license: licenseFor(source, id, setup.galleryOrigin),
      });
      return reply.status(201).send({ asset });
    });
  };
