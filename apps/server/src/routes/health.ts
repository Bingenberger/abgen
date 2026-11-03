import type { FastifyPluginAsync } from 'fastify';
import type { Storage } from '../repositories/index.js';

export interface HealthOptions {
  storage: Storage | null;
  version: string;
  pdf?: () => Promise<boolean>;
}

/** `GET /api/health` – Zustand von Server und Speicher. */
export const healthRoutes =
  ({ storage, version, pdf }: HealthOptions): FastifyPluginAsync =>
  async (app) => {
    app.get('/api/health', async () => {
      const database = storage && (await storage.ping()) ? 'ok' : 'nicht erreichbar';
      const renderer = pdf ? await pdf().catch(() => false) : null;
      return {
        status: database === 'ok' && renderer !== false ? 'ok' : 'degraded',
        version,
        database,
        ...(renderer === null ? {} : { pdf: renderer ? 'ok' : 'nicht erreichbar' }),
      };
    });
  };
