/**
 * Ordner (Dezember 2026): eigene Ordner jeder Lehrkraft unter `/api/folders`, Ordner der
 * Schulbibliothek unter `/api/school/folders` – lesen alle, pflegen nur die Betreuung.
 * Die Regeln (Name, Tiefe, Zyklen) stehen in `@abgen/model`.
 */
import { cleanFolderName, FOLDER_MESSAGES, placementProblem } from '@abgen/model';
import type { FastifyPluginAsync, FastifyReply, FastifyRequest } from 'fastify';
import { z } from 'zod';
import { currentUser } from './auth.js';
import type { FolderRecord, Storage, UserRecord } from '../repositories/index.js';

const paramsSchema = z.object({ id: z.string().uuid() });
const createSchema = z.object({
  name: z.string().max(200),
  parentId: z.string().uuid().nullable().default(null),
});
const patchSchema = z.object({
  name: z.string().max(200).optional(),
  parentId: z.string().uuid().nullable().optional(),
});

export interface FolderRoutesOptions {
  storage: Storage;
}

/** Status für eine Regelverletzung: unbekannter Ordner → 404, sonst 400. */
export function problemStatus(problem: string): number {
  return problem === FOLDER_MESSAGES.notFound ? 404 : 400;
}

const summary = (folder: FolderRecord, documentCount = 0) => ({
  id: folder.id,
  parentId: folder.parentId,
  name: folder.name,
  documentCount,
});

export const folderRoutes =
  ({ storage }: FolderRoutesOptions): FastifyPluginAsync =>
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

    /** Eigentümer der Ordner eines Bereichs: Lehrkraft oder Schule (`null`). */
    const register = (base: string, school: boolean) => {
      const owner = (user: UserRecord) => (school ? null : user.id);

      /** Nur die Betreuung pflegt Schulordner. */
      const mayEdit = async (user: UserRecord, reply: FastifyReply) => {
        if (school && user.role !== 'admin') {
          await reply.status(403).send({ error: 'Nur die Betreuung pflegt die Schulbibliothek.' });
          return false;
        }
        return true;
      };

      const ownFolder = async (user: UserRecord, id: string) => {
        const folder = await storage.folders.get(id);
        return folder && folder.ownerId === owner(user) ? folder : null;
      };

      app.get(base, async (request, reply) => {
        const user = await requireUser(request, reply);
        if (!user) return reply;
        const folders = await storage.folders.list(owner(user));
        return school
          ? { folders, unsortedCount: await storage.folders.unsortedCount() }
          : { folders };
      });

      app.post(base, async (request, reply) => {
        const user = await requireUser(request, reply);
        if (!user || !(await mayEdit(user, reply))) return reply;
        const body = createSchema.safeParse(request.body ?? {});
        if (!body.success) return reply.status(400).send({ error: 'Ungültige Angabe' });
        const folders = await storage.folders.list(owner(user));
        const problem = placementProblem(folders, body.data);
        if (problem) return reply.status(problemStatus(problem)).send({ error: problem });
        const cleaned = cleanFolderName(body.data.name) as { name: string };
        const folder = await storage.folders.create(owner(user), body.data.parentId, cleaned.name);
        return reply.status(201).send({ folder: summary(folder) });
      });

      app.patch(`${base}/:id`, async (request, reply) => {
        const user = await requireUser(request, reply);
        if (!user || !(await mayEdit(user, reply))) return reply;
        const params = paramsSchema.safeParse(request.params);
        const body = patchSchema.safeParse(request.body ?? {});
        if (!params.success || !body.success) {
          return reply.status(400).send({ error: 'Ungültige Angabe' });
        }
        const existing = await ownFolder(user, params.data.id);
        if (!existing) return reply.status(404).send({ error: FOLDER_MESSAGES.notFound });
        const change = {
          id: existing.id,
          name: body.data.name ?? existing.name,
          parentId: body.data.parentId === undefined ? existing.parentId : body.data.parentId,
        };
        const folders = await storage.folders.list(owner(user));
        const problem = placementProblem(folders, change);
        if (problem) return reply.status(problemStatus(problem)).send({ error: problem });
        const cleaned = cleanFolderName(change.name) as { name: string };
        const folder = await storage.folders.update(existing.id, {
          name: cleaned.name,
          parentId: change.parentId,
        });
        const count = folders.find((entry) => entry.id === existing.id)?.documentCount ?? 0;
        return { folder: summary(folder!, count) };
      });

      app.delete(`${base}/:id`, async (request, reply) => {
        const user = await requireUser(request, reply);
        if (!user || !(await mayEdit(user, reply))) return reply;
        const params = paramsSchema.safeParse(request.params);
        if (!params.success) return reply.status(400).send({ error: 'Ungültige Angabe' });
        const existing = await ownFolder(user, params.data.id);
        if (!existing) return reply.status(404).send({ error: FOLDER_MESSAGES.notFound });
        if (!(await storage.folders.isEmpty(existing.id))) {
          return reply.status(409).send({ error: FOLDER_MESSAGES.notEmpty });
        }
        await storage.folders.remove(existing.id);
        return { ok: true };
      });
    };

    register('/api/folders', false);
    register('/api/school/folders', true);
  };
