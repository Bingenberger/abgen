/** Vorlagen in der Browser-Datenbank – Verhalten wie die Server-Routen `/api/templates`. */
import { documentFromTemplate, fillTasks } from '@abgen/generators';
import {
  documentFromStarter,
  newId,
  STARTER_TEMPLATES,
  type WorksheetDocument,
} from '@abgen/model';
import { pagePreviewSvg } from '@abgen/render';
import { ApiError, type TemplateSummary } from '../../api/types.js';
import { validDocument } from './documents.js';
import {
  markChanged,
  readSetting,
  result,
  transact,
  writeSetting,
  type OpenDatabase,
} from './db.js';

export interface TemplateRecord {
  id: string;
  title: string;
  category: string;
  scope: 'private' | 'school';
  preview: string;
  updatedAt: string;
  body: WorksheetDocument;
}

const NOT_FOUND = 'Vorlage nicht gefunden';

/** Vorschauen der eingebauten Vorlagen ändern sich nicht: einmal berechnen. */
let starterPreviews: Map<string, string> | null = null;
function starterPreview(id: string): string {
  starterPreviews ??= new Map(
    STARTER_TEMPLATES.map((template) => [template.id, pagePreviewSvg(template.build({ seed: 1 }))]),
  );
  return starterPreviews.get(id) ?? '';
}

export function templateStore(open: OpenDatabase, authorId: string) {
  const own = (id: string) =>
    transact(open, ['templates'], 'readonly', (transaction) =>
      result(
        transaction.objectStore('templates').get(id) as IDBRequest<TemplateRecord | undefined>,
      ),
    );

  /** Neues Blatt aus einer eingebauten oder eigenen Vorlage (noch nicht gespeichert). */
  const build = async (id: string, title?: string): Promise<WorksheetDocument> => {
    const options = { authorId, ...(title ? { title } : {}) };
    const starter = documentFromStarter(id, options);
    if (starter) return fillTasks(starter);
    const template = await own(id);
    if (!template) throw new ApiError(404, NOT_FOUND);
    return documentFromTemplate(template.body, options);
  };

  return {
    build,

    list: () =>
      transact(open, ['templates', 'settings'], 'readonly', async (transaction) => {
        const stored = (await result(
          transaction.objectStore('templates').getAll(),
        )) as TemplateRecord[];
        const favorites = await readSetting<string[]>(transaction, 'favorites', []);
        const defaultTemplateId = await readSetting<string | null>(
          transaction,
          'defaultTemplateId',
          null,
        );
        const builtIn: TemplateSummary[] = STARTER_TEMPLATES.map((template) => ({
          id: template.id,
          title: template.title,
          category: template.category,
          scope: 'builtin',
          description: template.description,
          preview: starterPreview(template.id),
          favorite: favorites.includes(template.id),
          isDefault: defaultTemplateId === template.id,
          builtIn: true,
        }));
        const mine: TemplateSummary[] = stored
          .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
          .map((template) => ({
            id: template.id,
            title: template.title,
            category: template.category,
            scope: template.scope,
            preview: template.preview,
            favorite: favorites.includes(template.id),
            isDefault: defaultTemplateId === template.id,
            builtIn: false,
            updatedAt: template.updatedAt,
          }));
        return { templates: [...builtIn, ...mine], defaultTemplateId };
      }),

    save(input: {
      title: string;
      category: string;
      scope: 'private' | 'school';
      document: WorksheetDocument;
    }) {
      const title = input.title.trim();
      if (!title) {
        throw new ApiError(400, 'Vorlage ist unvollständig', [
          { path: 'title', message: 'Bitte einen Namen angeben.' },
        ]);
      }
      const body = validDocument(input.document);
      const entry: TemplateRecord = {
        id: newId(),
        title,
        category: input.category.trim() || 'Allgemein',
        scope: input.scope,
        preview: pagePreviewSvg(body),
        updatedAt: new Date().toISOString(),
        body,
      };
      return transact(open, ['templates', 'settings'], 'readwrite', async (transaction) => {
        transaction.objectStore('templates').put(entry);
        markChanged(transaction);
        return { id: entry.id, title: entry.title };
      });
    },

    remove: (id: string) =>
      transact(open, ['templates', 'settings'], 'readwrite', async (transaction) => {
        const store = transaction.objectStore('templates');
        if (!(await result(store.get(id)))) throw new ApiError(404, NOT_FOUND);
        store.delete(id);
        markChanged(transaction);
        return { ok: true as const };
      }),

    setFavorite: (id: string, favorite: boolean) =>
      transact(open, ['settings'], 'readwrite', async (transaction) => {
        const favorites = await readSetting<string[]>(transaction, 'favorites', []);
        const next = favorites.filter((entry) => entry !== id);
        if (favorite) next.push(id);
        writeSetting(transaction, 'favorites', next);
        markChanged(transaction);
        return { id, favorite };
      }),

    setDefault: (templateId: string | null) =>
      transact(open, ['settings'], 'readwrite', async (transaction) => {
        writeSetting(transaction, 'defaultTemplateId', templateId);
        markChanged(transaction);
        return { templateId };
      }),
  };
}
