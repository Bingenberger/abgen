import type { FastifyPluginAsync } from 'fastify';
import type { Storage } from '../repositories/index.js';

export interface HealthOptions {
  storage: Storage | null;
  version: string;
}

/** `GET /api/health` – Zustand von Server und Speicher. */
export const healthRoutes =
  ({ storage, version }: HealthOptions): FastifyPluginAsync =>
  async (app) => {
    app.get('/api/health', async () => {
      const database = storage && (await storage.ping()) ? 'ok' : 'nicht erreichbar';
      return {
        status: database === 'ok' ? 'ok' : 'degraded',
        version,
        database,
      };
    });
  };
