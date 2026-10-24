import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import cors from '@fastify/cors';
import fastifyStatic from '@fastify/static';
import Fastify, { type FastifyInstance } from 'fastify';
import { createDatabase, type Database } from './db/client.js';
import { healthRoutes } from './routes/health.js';
import { fontRoutes } from './routes/fonts.js';
import type { Config } from './config.js';

export const SERVER_VERSION = '0.1.0';

export interface BuildAppOptions {
  config: Config;
  /** Vorhandene Datenbank verwenden (Tests) oder `null` für „ohne Datenbank“. */
  db?: Database | null;
}

const fontsDir = fileURLToPath(new URL('../../../assets/fonts', import.meta.url));

/** Baut die API-Anwendung; `listen` erfolgt in `index.ts`. */
export async function buildApp({ config, db }: BuildAppOptions): Promise<FastifyInstance> {
  const app = Fastify({
    logger: { level: config.LOG_LEVEL },
  });

  const database = db === undefined ? createDatabase(config.DATABASE_URL).db : db;

  await app.register(cors, { origin: config.WEB_ORIGIN });

  if (existsSync(fontsDir)) {
    await app.register(fastifyStatic, {
      root: fontsDir,
      prefix: '/fonts/',
      decorateReply: false,
    });
  }

  await app.register(healthRoutes({ db: database, version: SERVER_VERSION }));
  await app.register(fontRoutes);

  app.setNotFoundHandler(async (request, reply) => {
    await reply.status(404).send({
      error: 'Nicht gefunden',
      message: `Die Adresse ${request.url} gibt es nicht.`,
    });
  });

  return app;
}
