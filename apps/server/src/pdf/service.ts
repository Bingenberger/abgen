import Fastify, { type FastifyInstance } from 'fastify';
import { z } from 'zod';
import type { Config } from '../config.js';

export const renderRequestSchema = z.object({
  /** Dokument-ID; der Dienst lädt die Druckansicht aus dem Editor. */
  documentId: z.string().min(1),
  variant: z.enum(['worksheet', 'solution']).default('worksheet'),
  /** Variantennummer für Serienblätter (A.6). */
  variantIndex: z.number().int().nonnegative().default(0),
});

/**
 * PDF-Dienst: eigener Container mit Chromium. Das Rendern der Druckansicht
 * entsteht in Phase 4; hier steht das Gerüst mit Zustandsendpunkt.
 */
export async function buildPdfService(config: Config): Promise<FastifyInstance> {
  const app = Fastify({ logger: { level: config.LOG_LEVEL } });

  app.get('/health', async () => ({ status: 'ok', renderer: 'chromium', ready: false }));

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
    return reply.status(501).send({
      error: 'Noch nicht verfügbar',
      message: 'Der PDF-Export entsteht in Phase 4.',
    });
  });

  return app;
}
