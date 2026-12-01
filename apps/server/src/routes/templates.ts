import {
  newId,
  STARTER_TEMPLATES,
  documentFromStarter,
  type WorksheetDocument,
} from '@abgen/model';
import { fillTasks } from '@abgen/generators';
import { pagePreviewSvg } from '@abgen/render';
import type { FastifyPluginAsync } from 'fastify';
import { z } from 'zod';
import { currentUser } from './auth.js';
import { parseBody } from './documents.js';
import type { Storage, TemplateScope } from '../repositories/index.js';

export interface TemplateView {
  id: string;
  title: string;
  category: string;
  /** `private`, `school` oder `builtin` für die mitgelieferten Vorlagen. */
  scope: TemplateScope | 'builtin';
  description?: string;
  preview: string;
  favorite: boolean;
  isDefault: boolean;
  /** Mitgelieferte Vorlagen lassen sich nicht ändern oder löschen. */
  builtIn: boolean;
  updatedAt?: string;
}

const createSchema = z.object({
  title: z.string().trim().min(1, { error: 'Bitte einen Namen angeben.' }),
  category: z.string().trim().min(1).default('Allgemein'),
  scope: z.enum(['private', 'school']).default('private'),
  document: z.unknown(),
});

const patchSchema = z.object({
  title: z.string().trim().min(1).optional(),
  category: z.string().trim().min(1).optional(),
  scope: z.enum(['private', 'school']).optional(),
});

/**
 * Neues Arbeitsblatt aus einer Vorlage: frische Kennungen, neuer Seed und
 * gewürfelte Aufgaben (Phase 4.3).
 */
export function documentFromTemplate(
  body: WorksheetDocument,
  options: { title?: string; authorId: string; now?: Date; seed?: number },
): WorksheetDocument {
  const now = (options.now ?? new Date()).toISOString();
  const seeded: WorksheetDocument = {
    ...body,
    id: newId(),
    seed: options.seed ?? Math.floor(Math.random() * 1_000_000),
    meta: {
      ...body.meta,
      title: options.title ?? body.meta.title,
      authorId: options.authorId,
      createdAt: now,
      updatedAt: now,
    },
    // Aufgaben neu würfeln, damit zwei Blätter aus einer Vorlage sich unterscheiden.
    pages: body.pages.map((page) => ({
      ...page,
      items: page.items.map((item) => (item.type === 'task' ? { ...item, resolved: [] } : item)),
    })),
  };
  return fillTasks(seeded);
}

export interface TemplateRoutesOptions {
  storage: Storage;
}

/** Vorlagen: mitgeliefert, eigene und schulweite (Phase 4.3). */
export const templateRoutes =
  ({ storage }: TemplateRoutesOptions): FastifyPluginAsync =>
  async (app) => {
    app.get('/api/templates', async (request, reply) => {
      const user = await currentUser(request, storage);
      if (!user) return reply.status(401).send({ error: 'Nicht angemeldet' });
      const [stored, favorites, defaultId] = await Promise.all([
        storage.templates.list(user.id),
        storage.templates.favorites(user.id),
        storage.templates.defaultTemplate(user.id),
      ]);

      const builtIn: TemplateView[] = STARTER_TEMPLATES.map((template) => ({
        id: template.id,
        title: template.title,
        category: template.category,
        scope: 'builtin',
        description: template.description,
        preview: pagePreviewSvg(template.build({ seed: 1 })),
        favorite: favorites.includes(template.id),
        isDefault: defaultId === template.id,
        builtIn: true,
      }));

      const own: TemplateView[] = stored.map((template) => ({
        id: template.id,
        title: template.title,
        category: template.category,
        scope: template.scope,
        preview: template.preview,
        favorite: favorites.includes(template.id),
        isDefault: defaultId === template.id,
        builtIn: false,
        updatedAt: template.updatedAt.toISOString(),
      }));

      return { templates: [...builtIn, ...own], defaultTemplateId: defaultId };
    });

    /** Aktuelles Blatt als Vorlage ablegen. */
    app.post('/api/templates', async (request, reply) => {
      const user = await currentUser(request, storage);
      if (!user) return reply.status(401).send({ error: 'Nicht angemeldet' });
      const parsed = createSchema.safeParse(request.body ?? {});
      if (!parsed.success) {
        return reply.status(400).send({
          error: 'Vorlage ist unvollständig',
          problems: parsed.error.issues.map((issue) => ({
            path: issue.path.join('.'),
            message: issue.message,
          })),
        });
      }
      const document = parseBody(parsed.data.document);
      if (!document.ok) {
        return reply
          .status(400)
          .send({ error: 'Dokument ist ungültig', problems: document.problems });
      }

      const record = await storage.templates.create(user.id, {
        title: parsed.data.title,
        category: parsed.data.category,
        scope: parsed.data.scope,
        body: document.document,
      });
      return reply.status(201).send({ id: record.id, title: record.title });
    });

    app.patch('/api/templates/:id', async (request, reply) => {
      const user = await currentUser(request, storage);
      if (!user) return reply.status(401).send({ error: 'Nicht angemeldet' });
      const { id } = z.object({ id: z.string().min(1) }).parse(request.params);
      const parsed = patchSchema.safeParse(request.body ?? {});
      if (!parsed.success) return reply.status(400).send({ error: 'Ungültige Angaben' });
      const record = await storage.templates.update(user.id, id, parsed.data);
      if (!record) return reply.status(404).send({ error: 'Vorlage nicht gefunden' });
      return { id: record.id, title: record.title, category: record.category, scope: record.scope };
    });

    app.delete('/api/templates/:id', async (request, reply) => {
      const user = await currentUser(request, storage);
      if (!user) return reply.status(401).send({ error: 'Nicht angemeldet' });
      const { id } = z.object({ id: z.string().min(1) }).parse(request.params);
      const removed = await storage.templates.remove(user.id, id);
      if (!removed) return reply.status(404).send({ error: 'Vorlage nicht gefunden' });
      return { ok: true };
    });

    app.put('/api/templates/:id/favorite', async (request, reply) => {
      const user = await currentUser(request, storage);
      if (!user) return reply.status(401).send({ error: 'Nicht angemeldet' });
      const { id } = z.object({ id: z.string().min(1) }).parse(request.params);
      const { favorite } = z
        .object({ favorite: z.boolean().default(true) })
        .parse(request.body ?? {});
      await storage.templates.setFavorite(user.id, id, favorite);
      return { id, favorite };
    });

    /** Vorlage, die „Neues Arbeitsblatt“ verwendet. */
    app.put('/api/templates/default', async (request, reply) => {
      const user = await currentUser(request, storage);
      if (!user) return reply.status(401).send({ error: 'Nicht angemeldet' });
      const { templateId } = z
        .object({ templateId: z.string().min(1).nullable() })
        .parse(request.body ?? {});
      await storage.templates.setDefaultTemplate(user.id, templateId);
      return { templateId };
    });

    /**
     * Blatt einer Vorlage zum Einfügen in ein bestehendes Blatt: wie beim
     * Anlegen aus der Vorlage (frische Kennungen, gewürfelte Aufgaben), aber
     * ohne es zu speichern.
     */
    app.get('/api/templates/:id/document', async (request, reply) => {
      const user = await currentUser(request, storage);
      if (!user) return reply.status(401).send({ error: 'Nicht angemeldet' });
      const { id } = z.object({ id: z.string().min(1) }).parse(request.params);
      const starter = documentFromStarter(id, { authorId: user.id });
      const document = starter
        ? fillTasks(starter)
        : await storage.templates
            .get(user.id, id)
            .then((template) =>
              template ? documentFromTemplate(template.body, { authorId: user.id }) : null,
            );
      if (!document) return reply.status(404).send({ error: 'Vorlage nicht gefunden' });
      return { document };
    });

    /** Neues Arbeitsblatt aus einer Vorlage anlegen. */
    app.post('/api/documents/from-template', async (request, reply) => {
      const user = await currentUser(request, storage);
      if (!user) return reply.status(401).send({ error: 'Nicht angemeldet' });
      const { templateId, title } = z
        .object({ templateId: z.string().min(1), title: z.string().trim().min(1).optional() })
        .parse(request.body ?? {});

      const starter = documentFromStarter(templateId, {
        authorId: user.id,
        ...(title ? { title } : {}),
      });
      const body = starter
        ? fillTasks(starter)
        : await storage.templates.get(user.id, templateId).then((template) =>
            template
              ? documentFromTemplate(template.body, {
                  authorId: user.id,
                  ...(title ? { title } : {}),
                })
              : null,
          );
      if (!body) return reply.status(404).send({ error: 'Vorlage nicht gefunden' });

      const record = await storage.documents.create(user.id, body);
      return reply.status(201).send({
        id: record.id,
        revision: record.revision,
        updatedAt: record.updatedAt,
      });
    });
  };
