import Fastify, { LogController, type FastifyInstance } from 'fastify';
import { chromium, type Browser } from 'playwright';
import { z } from 'zod';
import type { Config } from '../config.js';

export const renderRequestSchema = z.object({
  /** Dokument-ID; der Dienst lädt die Druckansicht aus dem Editor. */
  documentId: z.string().min(1),
  /** Arbeitsblatt, Lösungsblatt oder beides hintereinander. */
  mode: z.enum(['worksheet', 'solution', 'both']).default('worksheet'),
  /** Anzahl der Varianten A, B, C … (Phase 4.2). */
  variants: z.number().int().min(1).max(26).default(1),
  /** Nur diese eine Variante drucken. */
  variantIndex: z.number().int().nonnegative().optional(),
  /** 0 = wie gespeichert, sonst werden die Aufgaben für diesen Druck gewürfelt. */
  jobSeed: z.number().int().default(0),
  /** 3 mm Beschnittzugabe mit Schnittmarken. */
  bleed: z.boolean().default(false),
  /** Eine Lerngruppe oder alle benutzten (`all`). */
  level: z.enum(['all', 'basic', 'standard', 'advanced']).optional(),
  /** `false` lässt das Lerngruppen-Zeichen weg. */
  stars: z.boolean().optional(),
  /** Zwei A5-Seiten auf ein A4-Blatt (doppelt oder fortlaufend). */
  twoUp: z.enum(['duplicate', 'sequential']).optional(),
  /** Kurzlebiger Token, mit dem die Seite das Dokument laden darf. */
  token: z.string().min(1),
});

export type RenderRequest = z.infer<typeof renderRequestSchema>;

/** Wartezeit, bis die Druckansicht fertig gezeichnet ist. */
const RENDER_TIMEOUT_MS = 45_000;

/** Baut die Adresse der Druckansicht (Arbeitsauftrag 4.1). */
export function printUrl(origin: string, request: RenderRequest): string {
  const url = new URL(`/print/${request.documentId}`, origin);
  url.searchParams.set('mode', request.mode);
  url.searchParams.set('variants', String(request.variants));
  if (request.variantIndex !== undefined) {
    url.searchParams.set('variant', String(request.variantIndex));
  }
  if (request.jobSeed !== 0) url.searchParams.set('reroll', String(request.jobSeed));
  if (request.bleed) url.searchParams.set('bleed', '1');
  if (request.level)
    url.searchParams.set('niveau', request.level === 'all' ? 'alle' : request.level);
  if (request.stars === false) url.searchParams.set('sterne', '0');
  if (request.twoUp) {
    url.searchParams.set('zweiAufA4', request.twoUp === 'duplicate' ? 'doppelt' : 'fortlaufend');
  }
  url.searchParams.set('token', request.token);
  return url.toString();
}

/**
 * Hält einen Chromium-Browser bereit. Der erste Auftrag startet ihn; stürzt er
 * ab, startet der nächste Auftrag einen neuen.
 */
function browserPool() {
  let browser: Browser | null = null;
  let starting: Promise<Browser> | null = null;

  const open = async (): Promise<Browser> => {
    if (browser?.isConnected()) return browser;
    starting ??= chromium
      .launch({
        timeout: 10000,
        args: ['--font-render-hinting=none', '--disable-lcd-text', '--disable-dev-shm-usage'],
      })
      .then((started) => {
        browser = started;
        starting = null;
        return started;
      })
      .catch((error: unknown) => {
        starting = null;
        throw error;
      });
    return starting;
  };

  return {
    open,
    ready: () => browser?.isConnected() === true,
    close: async () => {
      await browser?.close().catch(() => undefined);
      browser = null;
    },
  };
}

/**
 * PDF-Dienst: eigener Container mit Chromium. Er lädt die Druckansicht des
 * Editors und druckt sie – gleiche Darstellung wie am Bildschirm (Phase 4.1).
 */
export async function buildPdfService(config: Config): Promise<FastifyInstance> {
  const app = Fastify({
    logController: new LogController({ disableRequestLogging: true }),
    logger: {
      level: config.LOG_LEVEL,
      serializers: { req: (request) => ({ method: request.method }) },
    },
    bodyLimit: 16 * 1024,
  });
  const pool = browserPool();
  let active = false;
  app.get('/health', async () => ({
    status: 'ok',
    renderer: 'chromium',
    ready: pool.ready(),
    active,
  }));
  app.get('/health/live', async () => ({ status: 'ok' }));
  app.get('/health/ready', async () => ({
    status: active ? 'busy' : 'ready',
    renderer: pool.ready() ? 'warm' : 'cold',
  }));
  app.setErrorHandler((_error, _request, reply) =>
    reply.code(503).send({ error: 'PDF-Dienst derzeit nicht verfügbar' }),
  );
  app.post('/render', async (request, reply) => {
    const parsed = renderRequestSchema.safeParse(request.body);
    if (!parsed.success) return reply.code(400).send({ error: 'Ungültige Anfrage' });
    if (active)
      return reply.code(429).send({ error: 'PDF-Dienst belegt; später erneut versuchen' });
    active = true;
    let context: Awaited<ReturnType<Browser['newContext']>> | undefined;
    let timer: ReturnType<typeof setTimeout> | undefined;
    try {
      const browser = await pool.open();
      context = await browser.newContext();
      const expected = new URL(config.WEB_ORIGIN).origin;
      await context.route('**/*', async (route) => {
        const url = new URL(route.request().url());
        if (url.origin === expected || url.protocol === 'data:' || url.protocol === 'blob:')
          await route.continue();
        else await route.abort();
      });
      const render = async () => {
        const page = await context!.newPage();
        const response = await page.goto(printUrl(config.WEB_ORIGIN, parsed.data), {
          waitUntil: 'load',
          timeout: RENDER_TIMEOUT_MS,
        });
        if (!response?.ok()) throw new Error('Print view unavailable');
        await page.waitForSelector('[data-print-ready]', {
          state: 'attached',
          timeout: RENDER_TIMEOUT_MS,
        });
        if (await page.locator('[role="alert"]').count()) throw new Error('Print view failed');
        await page.evaluate('document.fonts.ready');
        const pdf = await page.pdf({
          printBackground: true,
          preferCSSPageSize: true,
          displayHeaderFooter: false,
        });
        if (pdf.byteLength > 64 * 1024 * 1024) throw new Error('Output limit');
        return pdf;
      };
      const deadline = new Promise<never>((_resolve, reject) => {
        timer = setTimeout(() => {
          void context?.close();
          reject(new Error('Render deadline'));
        }, RENDER_TIMEOUT_MS);
      });
      const pdf = await Promise.race([render(), deadline]);
      return reply
        .type('application/pdf')
        .header('Content-Length', String(pdf.byteLength))
        .send(pdf);
    } catch {
      return reply.code(503).send({ error: 'PDF konnte derzeit nicht erzeugt werden' });
    } finally {
      if (timer) clearTimeout(timer);
      await context?.close().catch(() => undefined);
      active = false;
    }
  });
  app.addHook('onClose', async () => {
    await pool.close();
  });
  return app;
}
