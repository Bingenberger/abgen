import { closeCollaboration } from '../platform/collab-state.js';
import type { FastifyPluginAsync, FastifyReply, FastifyRequest } from 'fastify';
import { z } from 'zod';
import { FOLDER_MESSAGES, parseIncomingDocument } from '@abgen/model';
import { currentUser } from './auth.js';
import { readableDocument } from '../auth/share.js';
import type { Storage, UserRecord } from '../repositories/index.js';

const listQuerySchema = z.object({
  q: z.string().optional(),
  limit: z.coerce.number().int().min(1).max(200).optional(),
  /** Eigene Liste: `root` oder Ordner-Id; Schulbibliothek: `unsorted` oder Ordner-Id. */
  folder: z.union([z.enum(['root', 'unsorted']), z.string().uuid()]).optional(),
});

/** `folder`-Angabe → `folderId` der Repositories (`null` = oberste Ebene/nicht einsortiert). */
const folderOption = (folder: string | undefined) =>
  folder === undefined
    ? {}
    : { folderId: folder === 'root' || folder === 'unsorted' ? null : folder };

const folderBodySchema = z.object({ folderId: z.string().uuid().nullable() });
const schoolBodySchema = z.object({
  shared: z.boolean(),
  folderId: z.string().uuid().nullable().optional(),
});

const paramsSchema = z.object({ id: z.string().min(1) });
const revisionParamsSchema = paramsSchema.extend({ revision: z.coerce.number().int().min(1) });

export interface DocumentRoutesOptions {
  storage: Storage;
}

/** Dokument prüfen: erst migrieren, dann Schema und Referenzen. */
export function parseBody(body: unknown) {
  return parseIncomingDocument(body);
}

export const documentRoutes =
  ({ storage }: DocumentRoutesOptions): FastifyPluginAsync =>
  async (app) => {
    const requireUser = async (
      request: FastifyRequest,
      reply: FastifyReply,
    ): Promise<UserRecord | null> => {
      const user = await currentUser(request, storage);
      if (!user) {
        await reply.status(401).send({ error: 'Nicht angemeldet' });
        return null;
      }
      return user;
    };

    app.get('/api/documents', async (request, reply) => {
      const user = await requireUser(request, reply);
      if (!user) return reply;
      const query = listQuerySchema.safeParse(request.query);
      if (!query.success) return reply.status(400).send({ error: 'Ungültige Suche' });
      const documents = await storage.documents.list(user.id, {
        ...(query.data.q ? { query: query.data.q } : {}),
        ...(query.data.limit ? { limit: query.data.limit } : {}),
        ...folderOption(query.data.folder),
      });
      return { documents };
    });

    app.post('/api/documents', async (request, reply) => {
      const user = await requireUser(request, reply);
      if (!user) return reply;
      const parsed = parseBody((request.body as { document?: unknown })?.document);
      if (!parsed.ok) {
        return reply
          .status(400)
          .send({ error: 'Dokument ist ungültig', problems: parsed.problems });
      }
      const record = await storage.documents.create(user.id, parsed.document);
      return reply.status(201).send({
        id: record.id,
        revision: record.revision,
        updatedAt: record.updatedAt,
      });
    });

    /**
     * Ein Blatt lesen. Statt der Anmeldung genügt ein Token: der Freigabe-Link
     * (Phase 4.4) oder der Auftrag des PDF-Dienstes (Phase 4.1).
     */
    app.get('/api/documents/:id', async (request, reply) => {
      const params = paramsSchema.parse(request.params);
      const token = z.object({ token: z.string().min(1).optional() }).safeParse(request.query)
        .data?.token;
      const record = await readableDocument(request, storage, params.id, token);
      if (!record && !token && !(await currentUser(request, storage))) {
        return reply.status(401).send({ error: 'Nicht angemeldet' });
      }
      if (!record) return reply.status(404).send({ error: 'Dokument nicht gefunden' });
      return {
        id: record.id,
        revision: record.revision,
        updatedAt: record.updatedAt,
        document: record.body,
      };
    });

    /** Autosave: speichert einen neuen Stand und legt eine Revision ab. */
    app.put('/api/documents/:id', async (request, reply) => {
      const user = await requireUser(request, reply);
      if (!user) return reply;
      const params = paramsSchema.parse(request.params);
      const parsed = parseBody((request.body as { document?: unknown })?.document);
      if (!parsed.ok) {
        return reply
          .status(400)
          .send({ error: 'Dokument ist ungültig', problems: parsed.problems });
      }
      const record = await storage.documents.update(user.id, params.id, parsed.document);
      if (!record) return reply.status(404).send({ error: 'Dokument nicht gefunden' });
      return { id: record.id, revision: record.revision, updatedAt: record.updatedAt };
    });

    /** Schulbibliothek: Blätter, die Kolleginnen freigegeben haben (Phase 8.4). */
    app.get('/api/documents/school', async (request, reply) => {
      const user = await requireUser(request, reply);
      if (!user) return reply;
      const query = listQuerySchema.safeParse(request.query);
      if (!query.success) return reply.status(400).send({ error: 'Ungültige Suche' });
      const documents = await storage.documents.schoolLibrary({
        ...(query.data.q ? { query: query.data.q } : {}),
        ...(query.data.limit ? { limit: query.data.limit } : {}),
        ...folderOption(query.data.folder),
      });
      return { documents };
    });

    /** Eigenes Blatt in einen eigenen Ordner legen (`null` = oberste Ebene). */
    app.put('/api/documents/:id/folder', async (request, reply) => {
      const user = await requireUser(request, reply);
      if (!user) return reply;
      const params = paramsSchema.parse(request.params);
      const body = folderBodySchema.safeParse(request.body ?? {});
      if (!body.success) return reply.status(400).send({ error: 'Ungültige Angabe' });
      const { folderId } = body.data;
      if (folderId !== null) {
        const folder = await storage.folders.get(folderId);
        if (!folder || folder.ownerId !== user.id) {
          return reply.status(404).send({ error: FOLDER_MESSAGES.notFound });
        }
      }
      const ok = await storage.documents.moveToFolder(user.id, params.id, folderId);
      if (!ok) return reply.status(404).send({ error: 'Dokument nicht gefunden' });
      return { folderId };
    });

    /** Eigenes Blatt für die Schule freigeben oder zurückziehen. */
    app.put('/api/documents/:id/school', async (request, reply) => {
      const user = await requireUser(request, reply);
      if (!user) return reply;
      const params = paramsSchema.parse(request.params);
      const body = schoolBodySchema.safeParse(request.body ?? {});
      if (!body.success) return reply.status(400).send({ error: 'Ungültige Angabe' });
      const { shared } = body.data;
      const folderId = shared ? (body.data.folderId ?? null) : null;
      const notFound = () => reply.status(404).send({ error: 'Dokument nicht gefunden' });

      // Die Besitzerin gibt frei; die Betreuung darf nur Freigegebenes umsortieren oder herausnehmen.
      const document = await storage.documents.getAny(params.id);
      if (!document) return notFound();
      const isOwner = document.ownerId === user.id;
      if (!isOwner && !(user.role === 'admin' && document.sharedWithSchool)) return notFound();

      if (shared) {
        if (folderId !== null) {
          const folder = await storage.folders.get(folderId);
          if (!folder || folder.ownerId !== null) {
            return reply.status(404).send({ error: FOLDER_MESSAGES.notFound });
          }
        } else if ((await storage.folders.list(null)).length > 0) {
          return reply.status(400).send({ error: FOLDER_MESSAGES.chooseSchoolFolder });
        }
      }
      const ok = await storage.documents.setSchoolShare(
        isOwner ? user.id : null,
        params.id,
        shared,
        folderId,
      );
      if (!ok) return notFound();
      return { shared, folderId };
    });

    /** Ein Blatt der Schulbibliothek in die eigene Liste kopieren. */
    app.post('/api/documents/:id/copy', async (request, reply) => {
      const user = await requireUser(request, reply);
      if (!user) return reply;
      const params = paramsSchema.parse(request.params);
      const source = await storage.documents.getAny(params.id);
      if (!source) return reply.status(404).send({ error: 'Dokument nicht gefunden' });
      if (source.ownerId !== user.id && !source.sharedWithSchool) {
        return reply.status(403).send({ error: 'Dieses Blatt ist nicht freigegeben.' });
      }
      const now = new Date().toISOString();
      const copy = {
        ...source.body,
        meta: {
          ...source.body.meta,
          title: `${source.body.meta.title} (Kopie)`,
          authorId: user.id,
          createdAt: now,
          updatedAt: now,
        },
      };
      const record = await storage.documents.create(user.id, copy);
      return reply.status(201).send({ id: record.id, title: record.title });
    });

    app.delete('/api/documents/:id', async (request, reply) => {
      const user = await requireUser(request, reply);
      if (!user) return reply;
      const params = paramsSchema.parse(request.params);
      const removed = await storage.documents.remove(user.id, params.id);
      if (!removed) return reply.status(404).send({ error: 'Dokument nicht gefunden' });
      return { ok: true };
    });

    app.get('/api/documents/:id/revisions', async (request, reply) => {
      const user = await requireUser(request, reply);
      if (!user) return reply;
      const params = paramsSchema.parse(request.params);
      const record = await storage.documents.get(user.id, params.id);
      if (!record) return reply.status(404).send({ error: 'Dokument nicht gefunden' });
      return { revisions: await storage.documents.revisions(user.id, params.id) };
    });

    app.get('/api/documents/:id/revisions/:revision', async (request, reply) => {
      const user = await requireUser(request, reply);
      if (!user) return reply;
      const params = revisionParamsSchema.parse(request.params);
      const body = await storage.documents.revision(user.id, params.id, params.revision);
      if (!body) return reply.status(404).send({ error: 'Revision nicht gefunden' });
      return { revision: params.revision, document: body };
    });

    /** Rücksprung: die gewählte Revision wird als neuer Stand gespeichert. */
    app.post('/api/documents/:id/revisions/:revision/restore', async (request, reply) => {
      const user = await requireUser(request, reply);
      if (!user) return reply;
      const params = revisionParamsSchema.parse(request.params);
      const body = await storage.documents.revision(user.id, params.id, params.revision);
      if (!body) return reply.status(404).send({ error: 'Revision nicht gefunden' });
      await closeCollaboration.get(params.id)?.();
      const record = await storage.documents.update(user.id, params.id, body);
      if (!record) return reply.status(404).send({ error: 'Dokument nicht gefunden' });
      return {
        id: record.id,
        revision: record.revision,
        restoredFrom: params.revision,
        document: record.body,
      };
    });
  };
