import { readdirSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { findTexts, findWords, textTopics } from '@abgen/text';
import type { FastifyPluginAsync } from 'fastify';
import { z } from 'zod';
import { currentUser } from './auth.js';
import type { Storage } from '../repositories/index.js';

/**
 * Inhalte (Phase 8.3): Lesetexte mit Filtern, Wörterbuch aus dem
 * Grundwortschatz und die Bildbibliothek. Alles liegt in der Instanz – es
 * werden keine fremden Dienste angefragt (Rahmenbedingung 5).
 */

const libraryDir = fileURLToPath(new URL('../../../../assets/library', import.meta.url));

export interface LibraryImage {
  id: string;
  title: string;
  /** Stilvarianten, die es zu diesem Motiv gibt. */
  styles: ('farbe' | 'umriss')[];
}

/** Motive der Bildbibliothek einlesen (einmal beim Start). */
export function readImageLibrary(directory = libraryDir): LibraryImage[] {
  if (!existsSync(directory)) return [];
  return readdirSync(directory, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => {
      const files = readdirSync(`${directory}/${entry.name}`);
      const styles = (['farbe', 'umriss'] as const).filter((style) =>
        files.includes(`${style}.svg`),
      );
      return {
        id: entry.name,
        title: entry.name.charAt(0).toLocaleUpperCase('de-DE') + entry.name.slice(1),
        styles: [...styles],
      };
    })
    .filter((entry) => entry.styles.length > 0)
    .sort((a, b) => a.title.localeCompare(b.title, 'de-DE'));
}

const textQuerySchema = z.object({
  minWords: z.coerce.number().int().min(0).optional(),
  maxWords: z.coerce.number().int().min(1).optional(),
  topic: z.string().optional(),
  grade: z.coerce.number().int().min(1).max(4).optional(),
  contains: z.string().optional(),
});

const wordQuerySchema = z.object({
  startsWith: z.string().optional(),
  contains: z.string().optional(),
  endsWith: z.string().optional(),
  syllables: z.coerce.number().int().min(1).max(8).optional(),
  maxLength: z.coerce.number().int().min(1).max(40).optional(),
  limit: z.coerce.number().int().min(1).max(500).default(100),
});

export interface LibraryRoutesOptions {
  storage: Storage;
}

export const libraryRoutes =
  ({ storage }: LibraryRoutesOptions): FastifyPluginAsync =>
  async (app) => {
    const images = readImageLibrary();

    app.get('/api/library/texts', async (request, reply) => {
      const user = await currentUser(request, storage);
      if (!user) return reply.status(401).send({ error: 'Nicht angemeldet' });
      const query = textQuerySchema.safeParse(request.query);
      if (!query.success) return reply.status(400).send({ error: 'Ungültiger Filter' });
      return { texts: findTexts(query.data), topics: textTopics() };
    });

    app.get('/api/library/words', async (request, reply) => {
      const user = await currentUser(request, storage);
      if (!user) return reply.status(401).send({ error: 'Nicht angemeldet' });
      const query = wordQuerySchema.safeParse(request.query);
      if (!query.success) return reply.status(400).send({ error: 'Ungültiger Filter' });
      const found = findWords(query.data);
      return { words: found, total: found.length };
    });

    app.get('/api/library/images', async (request, reply) => {
      const user = await currentUser(request, storage);
      if (!user) return reply.status(401).send({ error: 'Nicht angemeldet' });
      return {
        images: images.map((entry) => ({
          ...entry,
          urls: Object.fromEntries(
            entry.styles.map((style) => [style, `/api/library/files/${entry.id}/${style}.svg`]),
          ),
        })),
        license: 'CC0-1.0',
      };
    });
  };
