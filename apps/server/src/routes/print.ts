import { isA5 } from '@abgen/render';
import type { FastifyPluginAsync } from 'fastify';
import { z } from 'zod';
import { currentUser } from './auth.js';
import { createShareToken, RENDER_TOKEN_TTL_MS } from '../auth/share.js';
import { hashToken } from '../auth/session.js';
import type { Config } from '../config.js';
import type { Storage } from '../repositories/index.js';

const paramsSchema = z.object({ id: z.string().min(1) });

export const printOptionsSchema = z.object({
  /** Arbeitsblatt, Lösungsblatt oder beides. */
  mode: z.enum(['worksheet', 'solution', 'both']).default('worksheet'),
  /** Anzahl der Varianten A, B, C … */
  variants: z.coerce.number().int().min(1).max(26).default(1),
  /** Für jeden Druckauftrag neu würfeln statt das gespeicherte Blatt zu drucken. */
  reroll: z.boolean().default(false),
  jobSeed: z.number().int().min(1).max(2147483647).optional(),
  /** 3 mm Beschnittzugabe für den Profidruck. */
  bleed: z.boolean().default(false),
  /** Freigabe-Link statt Anmeldung (Phase 4.4). */
  token: z.string().min(1).optional(),
  /** Eine Lerngruppe drucken oder alle benutzten nacheinander (`all`). */
  level: z.enum(['all', 'basic', 'standard', 'advanced']).optional(),
  /** Lerngruppen-Zeichen oben rechts aufs Blatt. */
  stars: z.boolean().default(true),
  /** Zwei A5-Seiten auf ein A4-Blatt: jede Seite doppelt oder fortlaufend. */
  twoUp: z.enum(['duplicate', 'sequential']).optional(),
});

export type PrintOptions = z.infer<typeof printOptionsSchema>;

/** Dateiname des Downloads – ohne Zeichen, die Dateisysteme stören. */
export function pdfFileName(title: string, options: PrintOptions): string {
  const safe =
    title
      .normalize('NFC')
      .replaceAll(/[^\p{L}\p{N} _-]/gu, '')
      .trim()
      .replaceAll(/\s+/gu, '-')
      .slice(0, 60) || 'Arbeitsblatt';
  const suffix =
    options.mode === 'solution' ? '-Loesungen' : options.mode === 'both' ? '-mit-Loesungen' : '';
  return `${safe}${suffix}.pdf`;
}

export interface PrintRoutesOptions {
  storage: Storage;
  config: Config;
  /** Austauschbar für Tests; sonst der PDF-Dienst im eigenen Container. */
  renderPdf?: (url: string, body: unknown) => Promise<Response>;
}

/**
 * Druck und Freigabe (Phase 4.1, 4.2 und 4.4). Der PDF-Dienst bekommt einen
 * kurzlebigen Token, mit dem die Druckansicht das Blatt laden darf – der
 * Chromium-Container kennt weder Konto noch Sitzung.
 */
export const printRoutes =
  ({
    storage,
    config,
    renderPdf = (url, body) => fetchPdf(url, body),
  }: PrintRoutesOptions): FastifyPluginAsync =>
  async (app) => {
    app.post('/api/documents/:id/pdf', async (request, reply) => {
      const params = paramsSchema.parse(request.params);
      const options = printOptionsSchema.safeParse(request.body ?? {});
      if (!options.success) {
        return reply.status(400).send({
          error: 'Ungültige Druckeinstellungen',
          problems: options.error.issues.map((issue) => ({
            path: issue.path.join('.'),
            message: issue.message,
          })),
        });
      }

      // Zugang: eigenes Blatt oder gültiger Freigabe-Link.
      const shareToken = options.data.token;
      let ownerId: string;
      if (shareToken) {
        const share = await storage.shares.find(hashToken(shareToken));
        if (!share || share.documentId !== params.id) {
          return reply.status(404).send({ error: 'Freigabe nicht gefunden' });
        }
        ownerId = share.ownerId;
      } else {
        const user = await currentUser(request, storage);
        if (!user) return reply.status(401).send({ error: 'Nicht angemeldet' });
        const own = await storage.documents.get(user.id, params.id);
        if (!own) return reply.status(404).send({ error: 'Dokument nicht gefunden' });
        ownerId = user.id;
      }

      const record = await storage.documents.getAny(params.id);
      if (!record) return reply.status(404).send({ error: 'Dokument nicht gefunden' });

      if (options.data.twoUp && !isA5(record.body.setup)) {
        return reply.status(400).send({ error: 'Zwei Seiten auf A4 gibt es nur für A5-Blätter.' });
      }

      const pages =
        record.body.pages.length * options.data.variants * (options.data.mode === 'both' ? 2 : 1);
      if (pages > 80)
        return reply.code(413).send({ error: 'Druckauftrag umfasst zu viele Seiten' });

      const token = createShareToken();
      await storage.shares.create({
        tokenHash: token.hash,
        documentId: params.id,
        ownerId,
        kind: 'render',
        expiresAt: new Date(Date.now() + RENDER_TOKEN_TTL_MS),
      });

      try {
        const response = await renderPdf(`${config.PDF_SERVICE_URL}/render`, {
          documentId: params.id,
          mode: options.data.mode,
          variants: options.data.variants,
          jobSeed: options.data.reroll ? (options.data.jobSeed ?? Date.now() % 100_000) : 0,
          bleed: options.data.bleed,
          ...(options.data.level ? { level: options.data.level } : {}),
          ...(options.data.stars ? {} : { stars: false }),
          // Beschnittzugabe gilt nur für einzelne Seiten im Profidruck.
          ...(options.data.twoUp && !options.data.bleed ? { twoUp: options.data.twoUp } : {}),
          token: token.token,
        });

        if (!response.ok) {
          const detail = (await response.json().catch(() => ({}))) as { message?: string };
          return reply
            .status(response.status === 429 ? 429 : response.status === 503 ? 503 : 502)
            .send({
              error: 'PDF konnte nicht erzeugt werden',
              message: detail.message ?? 'Der PDF-Dienst antwortete nicht wie erwartet.',
            });
        }

        const pdf = Buffer.from(await response.arrayBuffer());
        return reply
          .header('Content-Type', 'application/pdf')
          .header(
            'Content-Disposition',
            `attachment; filename="${pdfFileName(record.title, options.data)}"`,
          )
          .send(pdf);
      } catch {
        return reply.status(503).send({
          error: 'PDF-Dienst nicht erreichbar',
          message: 'Der Dienst für den PDF-Druck läuft gerade nicht.',
        });
      } finally {
        await storage.shares.remove(ownerId, token.hash);
      }
    });

    /** Privaten Link anlegen (Lesen und PDF-Download, Phase 4.4). */
    app.post('/api/documents/:id/shares', async (request, reply) => {
      const user = await currentUser(request, storage);
      if (!user) return reply.status(401).send({ error: 'Nicht angemeldet' });
      const params = paramsSchema.parse(request.params);
      const record = await storage.documents.get(user.id, params.id);
      if (!record) return reply.status(404).send({ error: 'Dokument nicht gefunden' });

      const body = z
        .object({ days: z.coerce.number().int().min(1).max(365).optional() })
        .safeParse(request.body ?? {});
      const days = body.success ? body.data.days : undefined;
      const token = createShareToken();
      const share = await storage.shares.create({
        tokenHash: token.hash,
        documentId: params.id,
        ownerId: user.id,
        kind: 'link',
        expiresAt: days ? new Date(Date.now() + days * 24 * 60 * 60 * 1000) : null,
      });

      return reply.status(201).send({
        token: token.token,
        tokenHash: share.tokenHash,
        createdAt: share.createdAt,
        expiresAt: share.expiresAt,
        url: `${config.WEB_ORIGIN}/?freigabe=${token.token}&blatt=${params.id}`,
      });
    });

    app.get('/api/documents/:id/shares', async (request, reply) => {
      const user = await currentUser(request, storage);
      if (!user) return reply.status(401).send({ error: 'Nicht angemeldet' });
      const params = paramsSchema.parse(request.params);
      const shares = await storage.shares.listForDocument(user.id, params.id);
      return {
        shares: shares.map((share) => ({
          tokenHash: share.tokenHash,
          createdAt: share.createdAt,
          expiresAt: share.expiresAt,
        })),
      };
    });

    app.delete('/api/documents/:id/shares/:tokenHash', async (request, reply) => {
      const user = await currentUser(request, storage);
      if (!user) return reply.status(401).send({ error: 'Nicht angemeldet' });
      const params = z
        .object({ id: z.string().min(1), tokenHash: z.string().min(1) })
        .parse(request.params);
      const removed = await storage.shares.remove(user.id, params.tokenHash);
      if (!removed) return reply.status(404).send({ error: 'Freigabe nicht gefunden' });
      return { ok: true };
    });
  };

async function fetchPdf(url: string, body: unknown): Promise<Response> {
  return fetch(url, {
    method: 'POST',
    signal: AbortSignal.timeout(50000),
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
}
