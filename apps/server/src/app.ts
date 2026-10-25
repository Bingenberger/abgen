import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import cookie from '@fastify/cookie';
import cors from '@fastify/cors';
import multipart from '@fastify/multipart';
import websocket from '@fastify/websocket';
import fastifyStatic from '@fastify/static';
import Fastify, { type FastifyInstance } from 'fastify';
import { healthRoutes } from './routes/health.js';
import { fontRoutes } from './routes/fonts.js';
import { authRoutes } from './routes/auth.js';
import { documentRoutes } from './routes/documents.js';
import { assetRoutes } from './routes/assets.js';
import { dictionaryRoutes } from './routes/dictionary.js';
import { userRoutes } from './routes/users.js';
import { printRoutes } from './routes/print.js';
import { templateRoutes } from './routes/templates.js';
import { exchangeRoutes, MAX_EXCHANGE_BYTES } from './routes/exchange.js';
import { playRoutes } from './routes/play.js';
import { libraryRoutes } from './routes/library.js';
import { collabRoutes } from './routes/collab.js';
import { createStorage, type Storage } from './repositories/index.js';
import type { Config } from './config.js';

export const SERVER_VERSION = '0.1.0';

export interface BuildAppOptions {
  config: Config;
  /** Vorhandenen Speicher verwenden (Tests); sonst nach Konfiguration. */
  storage?: Storage;
  /** PDF-Dienst austauschen (Tests); sonst der Container aus PDF_SERVICE_URL. */
  renderPdf?: (url: string, body: unknown) => Promise<Response>;
}

const fontsDir = fileURLToPath(new URL('../../../assets/fonts', import.meta.url));
const dictionariesDir = fileURLToPath(new URL('../../../assets/dictionaries', import.meta.url));
const libraryDir = fileURLToPath(new URL('../../../assets/library', import.meta.url));

/** Baut die API-Anwendung; `listen` erfolgt in `index.ts`. */
export async function buildApp({
  config,
  storage: provided,
  renderPdf,
}: BuildAppOptions): Promise<FastifyInstance> {
  const storage = provided ?? createStorage(config);
  const app = Fastify({
    logger: { level: config.LOG_LEVEL },
  });

  await app.register(cors, { origin: config.WEB_ORIGIN, credentials: true });
  await app.register(cookie);
  await app.register(multipart, { limits: { fileSize: MAX_EXCHANGE_BYTES, files: 1 } });
  // Gemeinsames Bearbeiten (Phase 8.4)
  await app.register(websocket);

  if (existsSync(fontsDir)) {
    await app.register(fastifyStatic, {
      root: fontsDir,
      prefix: '/fonts/',
      decorateReply: false,
    });
  }

  if (existsSync(dictionariesDir)) {
    await app.register(fastifyStatic, {
      root: dictionariesDir,
      prefix: '/dictionaries/',
      decorateReply: false,
    });
  }

  if (existsSync(libraryDir)) {
    await app.register(fastifyStatic, {
      root: libraryDir,
      // Unter /api/, damit Entwicklungs- und Betriebs-Proxy die Dateien finden.
      prefix: '/api/library/files/',
      decorateReply: false,
    });
  }

  await app.register(healthRoutes({ storage, version: SERVER_VERSION }));
  await app.register(fontRoutes);
  await app.register(authRoutes({ storage, config }));
  await app.register(documentRoutes({ storage }));
  await app.register(assetRoutes({ storage }));
  await app.register(dictionaryRoutes({ storage }));
  await app.register(userRoutes({ storage }));
  await app.register(printRoutes({ storage, config, ...(renderPdf ? { renderPdf } : {}) }));
  await app.register(templateRoutes({ storage }));
  await app.register(exchangeRoutes({ storage, version: SERVER_VERSION }));
  await app.register(playRoutes({ storage }));
  await app.register(libraryRoutes({ storage }));
  await app.register(collabRoutes({ storage }));

  // Nur selbst angelegte Speicher wieder schließen; übergebene gehören dem Aufrufer.
  if (!provided) {
    app.addHook('onClose', async () => {
      await storage.close();
    });
  }

  app.setNotFoundHandler(async (request, reply) => {
    await reply.status(404).send({
      error: 'Nicht gefunden',
      message: `Die Adresse ${request.url} gibt es nicht.`,
    });
  });

  return app;
}
