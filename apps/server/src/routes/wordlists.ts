import { builtInWordList, builtInWordLists } from '@abgen/text';
import type { FastifyPluginAsync } from 'fastify';
import { currentUser } from './auth.js';
import type { Storage } from '../repositories/index.js';

/**
 * Eingebaute Wortlisten der Werkstatt (Dezember 2026). Eigene Listen der Lehrkraft liegen
 * als „Wortsuche-Themen“ im persönlichen Wörterbuch (`/api/dictionary`).
 */
export const wordListRoutes =
  ({ storage }: { storage: Storage }): FastifyPluginAsync =>
  async (app) => {
    app.get('/api/wordlists', async (request, reply) => {
      const user = await currentUser(request, storage);
      if (!user) return reply.status(401).send({ error: 'Nicht angemeldet' });
      return { lists: builtInWordLists() };
    });

    app.get<{ Params: { id: string } }>('/api/wordlists/:id', async (request, reply) => {
      const user = await currentUser(request, storage);
      if (!user) return reply.status(401).send({ error: 'Nicht angemeldet' });
      const list = builtInWordList(request.params.id);
      if (!list) return reply.status(404).send({ error: 'Diese Wortliste gibt es nicht.' });
      return reply.header('Cache-Control', 'private, max-age=3600').send({ list });
    });
  };
