import { randomInt } from 'node:crypto';
import type { FastifyPluginAsync } from 'fastify';
import { z } from 'zod';
import { evaluateAnswers, solutionTargets, targetKey } from '@abgen/model';
import { currentUser } from './auth.js';
import type { Storage } from '../repositories/index.js';

/**
 * Digitale Blätter (Phase 7.1/7.5/7.7): Kurzcode je Blatt, Zugriff ohne Konto
 * über `/api/play/:code` und pseudonyme Abgaben.
 */

/** Zeichen ohne Verwechslungsgefahr (kein O/0, I/1). */
const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
export const CODE_LENGTH = 6;

export function newPlayCode(): string {
  let code = '';
  for (let index = 0; index < CODE_LENGTH; index += 1) {
    code += ALPHABET[randomInt(ALPHABET.length)];
  }
  return code;
}

const paramsSchema = z.object({ id: z.string().min(1) });
const codeSchema = z.object({ code: z.string().min(4).max(12) });

const submissionSchema = z.object({
  pseudonymId: z.string().trim().min(1).max(60),
  answers: z.record(z.string(), z.union([z.string(), z.number(), z.boolean(), z.null()])),
  attempts: z.record(z.string(), z.number().int().nonnegative()).default({}),
  completed: z.boolean().default(false),
  documentRevision: z.number().int().positive().optional(),
});

export interface PlayRoutesOptions {
  storage: Storage;
}

export const playRoutes =
  ({ storage }: PlayRoutesOptions): FastifyPluginAsync =>
  async (app) => {
    /** Kurzcode anlegen (nur die Besitzerin). */
    app.post('/api/documents/:id/play-code', async (request, reply) => {
      const user = await currentUser(request, storage);
      if (!user) return reply.status(401).send({ error: 'Nicht angemeldet' });
      const params = paramsSchema.parse(request.params);
      const record = await storage.documents.get(user.id, params.id);
      if (!record) return reply.status(404).send({ error: 'Dokument nicht gefunden' });

      const body = z
        .object({ collectResults: z.boolean().default(false) })
        .safeParse(request.body ?? {});
      const collectResults = body.success ? body.data.collectResults : false;

      // Bei einem Zusammenstoß einfach einen neuen Code ziehen.
      for (let attempt = 0; attempt < 10; attempt += 1) {
        const code = newPlayCode();
        if (await storage.play.findCode(code)) continue;
        const created = await storage.play.createCode({
          code,
          documentId: params.id,
          ownerId: user.id,
          collectResults,
        });
        return reply.status(201).send({
          code: created.code,
          collectResults: created.collectResults,
          createdAt: created.createdAt,
        });
      }
      return reply.status(503).send({ error: 'Kein freier Code gefunden' });
    });

    app.get('/api/documents/:id/play-codes', async (request, reply) => {
      const user = await currentUser(request, storage);
      if (!user) return reply.status(401).send({ error: 'Nicht angemeldet' });
      const params = paramsSchema.parse(request.params);
      const codes = await storage.play.codesForDocument(user.id, params.id);
      return {
        codes: codes.map((entry) => ({
          code: entry.code,
          collectResults: entry.collectResults,
          createdAt: entry.createdAt,
        })),
      };
    });

    app.delete('/api/play-codes/:code', async (request, reply) => {
      const user = await currentUser(request, storage);
      if (!user) return reply.status(401).send({ error: 'Nicht angemeldet' });
      const params = codeSchema.parse(request.params);
      const removed = await storage.play.removeCode(user.id, params.code);
      if (!removed) return reply.status(404).send({ error: 'Code nicht gefunden' });
      return { ok: true };
    });

    /** Blatt zum Lösen holen – ohne Konto, nur mit dem Code. */
    app.get('/api/play/:code', async (request, reply) => {
      const params = codeSchema.safeParse(request.params);
      if (!params.success) return reply.status(400).send({ error: 'Ungültiger Code' });
      const entry = await storage.play.findCode(params.data.code);
      if (!entry) return reply.status(404).send({ error: 'Diesen Code gibt es nicht.' });
      const record = await storage.documents.getAny(entry.documentId);
      if (!record) return reply.status(404).send({ error: 'Blatt nicht gefunden' });

      return {
        code: entry.code,
        documentId: record.id,
        revision: record.revision,
        collectResults: entry.collectResults,
        document: record.body,
      };
    });

    /** Abgabe eines Kindes (pseudonym, Phase 7.7). */
    app.post('/api/play/:code/submission', async (request, reply) => {
      const params = codeSchema.safeParse(request.params);
      if (!params.success) return reply.status(400).send({ error: 'Ungültiger Code' });
      const entry = await storage.play.findCode(params.data.code);
      if (!entry) return reply.status(404).send({ error: 'Diesen Code gibt es nicht.' });
      if (!entry.collectResults) {
        return reply.status(403).send({
          error: 'Keine Rückmeldung',
          message: 'Für dieses Blatt werden keine Ergebnisse gesammelt.',
        });
      }

      const parsed = submissionSchema.safeParse(request.body ?? {});
      if (!parsed.success) return reply.status(400).send({ error: 'Ungültige Abgabe' });
      const record = await storage.documents.getAny(entry.documentId);
      if (!record) return reply.status(404).send({ error: 'Blatt nicht gefunden' });

      if (
        parsed.data.documentRevision !== undefined &&
        parsed.data.documentRevision !== record.revision
      ) {
        return reply
          .status(409)
          .send({
            error: 'Das Blatt wurde geändert.',
            message:
              'Die Lehrkraft hat das Blatt geändert. Bitte lade das Blatt neu. Deine bisherige Abgabe bleibt auf diesem Gerät gespeichert.',
          });
      }
      const targets = solutionTargets(record.body);
      const completed =
        targets.length > 0 &&
        Object.values(evaluateAnswers(record.body, parsed.data.answers)).every(Boolean);
      const saved = await storage.play.saveSubmission({
        documentId: entry.documentId,
        documentRevision: record.revision,
        pseudonymId: parsed.data.pseudonymId,
        answers: parsed.data.answers,
        attempts: parsed.data.attempts,
        completed,
        completedAt: completed ? new Date() : null,
      });
      return reply.status(201).send({ id: saved.id, completed: saved.completed });
    });

    /** Übersicht für die Lehrkraft. */
    app.get('/api/documents/:id/submissions', async (request, reply) => {
      const user = await currentUser(request, storage);
      if (!user) return reply.status(401).send({ error: 'Nicht angemeldet' });
      const params = paramsSchema.parse(request.params);
      const entries = await storage.play.submissions(user.id, params.id);
      const document = await storage.documents.get(user.id, params.id);
      const targets = document ? solutionTargets(document.body) : [];
      return {
        submissions: entries.map((entry) => {
          const checked =
            document && entry.documentRevision === document.revision
              ? evaluateAnswers(document.body, entry.answers)
              : null;
          return {
            pseudonymId: entry.pseudonymId,
            documentRevision: entry.documentRevision,
            answers: entry.answers,
            attempts: entry.attempts,
            completed: entry.completed,
            completedAt: entry.completedAt,
            currentRevision: document?.revision,
            correct: checked ? Object.values(checked).filter(Boolean).length : null,
            total: entry.documentRevision === document?.revision ? targets.length : null,
            details:
              entry.documentRevision === document?.revision
                ? targets.map((target) => ({
                    label: target.label,
                    page: target.pageIndex + 1,
                    answer: entry.answers[targetKey(target)] ?? '',
                    correct: checked?.[targetKey(target)] ?? false,
                    attempts: entry.attempts[targetKey(target)] ?? 0,
                  }))
                : [],
          };
        }),
      };
    });
  };
