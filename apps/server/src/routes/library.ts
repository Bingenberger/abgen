import { findTexts, LENGTHS, libraryTexts, textFacets } from '@abgen/text';
import type { FastifyPluginAsync } from 'fastify';
import { z } from 'zod';
import { currentUser } from './auth.js';
import type { Storage } from '../repositories/index.js';

/**
 * Textbibliothek (Dezember 2026): Lese-, Abschreib- und Grammatiktexte mit Filtern.
 * Wörter liefert die Wortlisten-Werkstatt (`routes/wordlists.ts`), Bilder die Bildsuche.
 * Alles liegt in der Instanz – es werden keine fremden Dienste angefragt.
 */

const textQuerySchema = z.object({
  topic: z.string().max(40).optional(),
  grade: z.coerce.number().int().min(1).max(4).optional(),
  type: z.string().max(40).optional(),
  focus: z.string().max(40).optional(),
  length: z.enum(LENGTHS as [string, ...string[]]).optional(),
  contains: z.string().max(80).optional(),
});

export interface LibraryRoutesOptions {
  storage: Storage;
}

export const libraryRoutes =
  ({ storage }: LibraryRoutesOptions): FastifyPluginAsync =>
  async (app) => {
    const all = libraryTexts();
    const facets = textFacets(all);

    app.get('/api/library/texts', async (request, reply) => {
      const user = await currentUser(request, storage);
      if (!user) return reply.status(401).send({ error: 'Nicht angemeldet' });
      const query = textQuerySchema.safeParse(request.query);
      if (!query.success) return reply.status(400).send({ error: 'Ungültiger Filter' });
      const { length, ...rest } = query.data;
      return {
        texts: findTexts({ ...rest, length: length as (typeof LENGTHS)[number] | undefined }, all),
        facets,
      };
    });
  };
