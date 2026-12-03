import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import cookie from '@fastify/cookie';
import cors from '@fastify/cors';
import multipart from '@fastify/multipart';
import websocket from '@fastify/websocket';
import fastifyStatic from '@fastify/static';
import Fastify, { LogController, type FastifyInstance } from 'fastify';
import { healthRoutes } from './routes/health.js';
import { fontRoutes } from './routes/fonts.js';
import { authRoutes } from './routes/auth.js';
import { documentRoutes } from './routes/documents.js';
import { assetRoutes } from './routes/assets.js';
import { imageSearchRoutes } from './routes/imageSearch.js';
import { phoneUploadRoutes } from './routes/phoneUploads.js';
import { dictionaryRoutes } from './routes/dictionary.js';
import { userRoutes } from './routes/users.js';
import { printRoutes } from './routes/print.js';
import { templateRoutes } from './routes/templates.js';
import { exchangeRoutes, MAX_EXCHANGE_BYTES } from './routes/exchange.js';
import { libraryRoutes } from './routes/library.js';
import { wordListRoutes } from './routes/wordlists.js';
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
    logController: new LogController({ disableRequestLogging: true }),
    bodyLimit: 2 * 1024 * 1024,
    requestTimeout: 15000,
    logger: {
      level: config.LOG_LEVEL,
      serializers: { req: (request) => ({ method: request.method }) },
    },
  });

  let checkedAt = 0;
  let healthy = false;
  app.addHook('onRequest', async (request, reply) => {
    reply.header('Referrer-Policy', 'no-referrer').header('X-Content-Type-Options', 'nosniff');
    const path = request.url.split('?')[0] ?? '/';
    if (path === '/api/health/live' || path === '/api/health/ready' || path === '/api/health')
      return;
    const safeInternalRender =
      ['GET', 'HEAD'].includes(request.method) &&
      !path.startsWith('/api/collab/') &&
      !!config.INTERNAL_WEB_ORIGIN &&
      request.headers.origin === config.INTERNAL_WEB_ORIGIN;
    if (
      request.headers.origin &&
      request.headers.origin !== config.WEB_ORIGIN &&
      !safeInternalRender
    )
      return reply.code(403).send({ error: 'Origin nicht zulässig' });
    if (
      !['GET', 'HEAD', 'OPTIONS'].includes(request.method) &&
      request.headers['x-abgen-request'] !== '1'
    )
      return reply.code(403).send({ error: 'Anfrage nicht zulässig' });
    if (Date.now() - checkedAt > 1000) {
      healthy = await storage.ready();
      checkedAt = Date.now();
    }
    if (!healthy) return reply.code(503).send({ error: 'Datenbank/Migration nicht bereit' });
  });
  app.get('/api/health/live', async () => ({ status: 'ok' }));
  app.get('/api/health/ready', async (_request, reply) => {
    const ready = await storage.ready();
    return reply.code(ready ? 200 : 503).send({ status: ready ? 'ok' : 'not-ready' });
  });
  app.setErrorHandler((error, _request, reply) => {
    const status = (error as { statusCode?: number }).statusCode;
    return reply
      .code(status && status >= 400 && status < 500 ? status : 503)
      .send({ error: 'Anfrage konnte nicht ausgeführt werden' });
  });

  await app.register(cors, {
    origin: [
      config.WEB_ORIGIN,
      ...(config.INTERNAL_WEB_ORIGIN ? [config.INTERNAL_WEB_ORIGIN] : []),
    ],
    credentials: true,
  });
  await app.register(cookie);
  await app.register(multipart, { limits: { fileSize: MAX_EXCHANGE_BYTES, files: 1 } });
  // Gemeinsames Bearbeiten (Phase 8.4)
  await app.register(websocket, { options: { maxPayload: 1024 * 1024 } });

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

  await app.register(
    healthRoutes({
      storage,
      version: SERVER_VERSION,
      ...(config.STORAGE === 'postgres'
        ? {
            pdf: async () => {
              try {
                return (
                  await fetch(config.PDF_SERVICE_URL + '/health/ready', {
                    signal: AbortSignal.timeout(500),
                  })
                ).ok;
              } catch {
                return false;
              }
            },
          }
        : {}),
    }),
  );
  await app.register(fontRoutes);
  await app.register(authRoutes({ storage, config }));
  await app.register(documentRoutes({ storage }));
  await app.register(assetRoutes({ storage }));
  await app.register(imageSearchRoutes({ storage, config }));
  await app.register(phoneUploadRoutes({ storage }));
  await app.register(dictionaryRoutes({ storage }));
  await app.register(userRoutes({ storage }));
  await app.register(printRoutes({ storage, config, ...(renderPdf ? { renderPdf } : {}) }));
  await app.register(templateRoutes({ storage }));
  await app.register(exchangeRoutes({ storage, version: SERVER_VERSION }));
  await app.register(libraryRoutes({ storage }));
  await app.register(wordListRoutes({ storage }));
  await app.register(collabRoutes({ storage }));

  const webRoot = resolve(process.env.WEB_ROOT ?? 'apps/web/dist');
  if (existsSync(webRoot)) {
    await app.register(fastifyStatic, { root: webRoot, prefix: '/', decorateReply: false });
  }
  // Nur selbst angelegte Speicher wieder schließen; übergebene gehören dem Aufrufer.
  if (!provided) {
    app.addHook('onClose', async () => {
      await storage.close();
    });
  }

  app.setNotFoundHandler(async (request, reply) => {
    const path = request.url.split('?')[0] ?? '/';
    if (
      existsSync(webRoot) &&
      path !== '/api' &&
      !path.startsWith('/api/') &&
      !path.split('/').some((part) => part.includes('.'))
    ) {
      return reply
        .type('text/html; charset=utf-8')
        .send(
          await import('node:fs/promises').then((fs) =>
            fs.readFile(resolve(webRoot, 'index.html')),
          ),
        );
    }
    return reply.status(404).send({ error: 'Nicht gefunden' });
  });

  return app;
}
