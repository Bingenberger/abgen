import type { FastifyPluginAsync } from 'fastify';
import { z } from 'zod';
import { currentUser } from './auth.js';
import type { Storage } from '../repositories/index.js';

const dictionarySchema = z.object({
  syllables: z.record(z.string(), z.string()).optional(),
  spelling: z.array(z.string().trim().min(1)).max(20_000).optional(),
  wordsearchTopics: z.record(z.string(), z.array(z.string())).optional(),
});

export interface DictionaryRoutesOptions {
  storage: Storage;
}

/**
 * Persönliches Wörterbuch einer Lehrkraft: eigene Wörter für die
 * Rechtschreibprüfung, Silbentrennung und Wortsuch-Themen (Anhang A.8).
 */
export const dictionaryRoutes =
  ({ storage }: DictionaryRoutesOptions): FastifyPluginAsync =>
  async (app) => {
    app.get('/api/dictionary', async (request, reply) => {
      const user = await currentUser(request, storage);
      if (!user) return reply.status(401).send({ error: 'Nicht angemeldet' });
      return { dictionary: await storage.dictionaries.get(user.id) };
    });

    app.put('/api/dictionary', async (request, reply) => {
      const user = await currentUser(request, storage);
      if (!user) return reply.status(401).send({ error: 'Nicht angemeldet' });
      const parsed = dictionarySchema.safeParse(request.body);
      if (!parsed.success) return reply.status(400).send({ error: 'Ungültige Angaben' });
      const current = await storage.dictionaries.get(user.id);
      const next = {
        syllables: parsed.data.syllables ?? current.syllables,
        spelling: [...new Set(parsed.data.spelling ?? current.spelling)].sort((a, b) =>
          a.localeCompare(b, 'de-DE'),
        ),
        wordsearchTopics: parsed.data.wordsearchTopics ?? current.wordsearchTopics,
      };
      return { dictionary: await storage.dictionaries.save(user.id, next) };
    });
  };
