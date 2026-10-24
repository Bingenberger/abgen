import type { FastifyPluginAsync } from 'fastify';
import { pingDatabase, type Database } from '../db/client.js';

export interface HealthOptions {
  db: Database | null;
  version: string;
}

/** `GET /api/health` – Zustand von Server und Datenbank. */
export const healthRoutes =
  ({ db, version }: HealthOptions): FastifyPluginAsync =>
  async (app) => {
    app.get('/api/health', async () => {
      const database = db && (await pingDatabase(db)) ? 'ok' : 'nicht erreichbar';
      return {
        status: database === 'ok' ? 'ok' : 'degraded',
        version,
        database,
      };
    });
  };
