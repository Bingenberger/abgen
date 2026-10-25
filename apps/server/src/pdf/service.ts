import Fastify, { type FastifyInstance } from 'fastify';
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
  /** Nur Felder dieser Niveau-Variante (Phase 8.2). */
  level: z.enum(['basic', 'standard', 'advanced']).optional(),
  /** Kurzlebiger Token, mit dem die Seite das Dokument laden darf. */
  token: z.string().min(1),
});

export type RenderRequest = z.infer<typeof renderRequestSchema>;

/** Wartezeit, bis die Druckansicht fertig gezeichnet ist. */
const RENDER_TIMEOUT_MS = 60_000;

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
  if (request.level) url.searchParams.set('niveau', request.level);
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
      .launch({ args: ['--font-render-hinting=none', '--disable-lcd-text'] })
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
  const app = Fastify({ logger: { level: config.LOG_LEVEL }, bodyLimit: 1024 * 1024 });
  const pool = browserPool();

  app.get('/health', async () => ({
    status: 'ok',
    renderer: 'chromium',
    ready: pool.ready(),
  }));

  app.post('/render', async (request, reply) => {
    const parsed = renderRequestSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.status(400).send({
        error: 'Ungültige Anfrage',
        issues: parsed.error.issues.map((issue) => ({
          path: issue.path.join('.'),
          message: issue.message,
        })),
      });
    }

    const browser = await pool.open();
    const context = await browser.newContext();
    try {
      const page = await context.newPage();
      const url = printUrl(config.WEB_ORIGIN, parsed.data);
      const response = await page.goto(url, {
        waitUntil: 'load',
        timeout: RENDER_TIMEOUT_MS,
      });
      if (!response || !response.ok()) {
        return reply.status(502).send({
          error: 'Druckansicht nicht erreichbar',
          message: `Die Seite antwortete mit ${response?.status() ?? 'keiner Antwort'}.`,
        });
      }

      // Die Druckansicht meldet sich, sobald alle Blätter stehen.
      await page.waitForSelector('[data-print-ready]', {
        state: 'attached',
        timeout: RENDER_TIMEOUT_MS,
      });
      const failed = await page.locator('[role="alert"]').count();
      if (failed > 0) {
        const message = await page.locator('[role="alert"]').first().innerText();
        return reply.status(404).send({ error: 'Blatt nicht ladbar', message });
      }
      await page.evaluate('document.fonts.ready');

      const pdf = await page.pdf({
        printBackground: true,
        preferCSSPageSize: true,
        displayHeaderFooter: false,
      });

      return reply
        .header('Content-Type', 'application/pdf')
        .header('Content-Length', String(pdf.byteLength))
        .send(pdf);
    } finally {
      await context.close().catch(() => undefined);
    }
  });

  app.addHook('onClose', async () => {
    await pool.close();
  });

  return app;
}
