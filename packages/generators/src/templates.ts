import { newId, type WorksheetDocument } from '@abgen/model';
import { fillTasks } from './variants.js';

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
