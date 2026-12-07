/** Blätter in der Browser-Datenbank – Verhalten wie die Server-Routen `/api/documents`. */
import {
  FOLDER_MESSAGES,
  newId,
  parseIncomingDocument,
  type WorksheetDocument,
} from '@abgen/model';
import { pagePreviewSvg } from '@abgen/render';
import { ApiError, type DocumentSummary } from '../../api/types.js';
import { markChanged, result, transact, type OpenDatabase } from './db.js';

export interface DocumentRecord {
  id: string;
  title: string;
  output: string;
  tags: string[];
  updatedAt: string;
  revision: number;
  preview: string;
  body: WorksheetDocument;
  /** Eigener Ordner; fehlt bei Blättern von vor den Ordnern (= oberste Ebene). */
  folderId?: string | null;
}

const NOT_FOUND = 'Dokument nicht gefunden';

/** Prüft ein Blatt wie der Server; ungültig → 400 mit Problemliste. */
export function validDocument(body: unknown): WorksheetDocument {
  const parsed = parseIncomingDocument(body);
  if (!parsed.ok) throw new ApiError(400, 'Dokument ist ungültig', parsed.problems);
  return parsed.document;
}

function record(id: string, body: WorksheetDocument, revision: number): DocumentRecord {
  return {
    id,
    title: body.meta.title,
    output: body.setup.output,
    tags: body.meta.tags,
    updatedAt: new Date().toISOString(),
    revision,
    preview: pagePreviewSvg(body),
    body,
  };
}

function summary(entry: DocumentRecord): DocumentSummary {
  return {
    id: entry.id,
    title: entry.title,
    output: entry.output,
    tags: entry.tags,
    updatedAt: entry.updatedAt,
    revision: entry.revision,
    preview: entry.preview,
    folderId: entry.folderId ?? null,
  };
}

let persistAsked = false;

/** Den Browser einmal bitten, die Daten nicht von selbst zu löschen. */
function askPersistence(): void {
  if (persistAsked) return;
  persistAsked = true;
  void globalThis.navigator?.storage?.persist?.().catch(() => false);
}

export function documentStore(open: OpenDatabase) {
  const create = (body: WorksheetDocument) =>
    transact(open, ['documents', 'settings'], 'readwrite', async (transaction) => {
      const entry = record(newId(), body, 1);
      transaction.objectStore('documents').put(entry);
      markChanged(transaction);
      askPersistence();
      return entry;
    });

  const get = async (id: string): Promise<DocumentRecord> => {
    const entry = await transact(open, ['documents'], 'readonly', (transaction) =>
      result(
        transaction.objectStore('documents').get(id) as IDBRequest<DocumentRecord | undefined>,
      ),
    );
    if (!entry) throw new ApiError(404, NOT_FOUND);
    return entry;
  };

  return {
    create,
    get,

    /**
     * `folder`: weglassen = alle, `null` = oberste Ebene, sonst Ordner-Id. Mit Suche wird
     * ordnerübergreifend gesucht; die Ordneransicht hat keine Grenze.
     */
    async list(query?: string, folder?: string | null): Promise<DocumentSummary[]> {
      const all = await transact(open, ['documents'], 'readonly', (transaction) =>
        result(transaction.objectStore('documents').getAll() as IDBRequest<DocumentRecord[]>),
      );
      const needle = query?.trim().toLowerCase();
      const byFolder = folder !== undefined && !needle;
      return all
        .filter((entry) => !byFolder || (entry.folderId ?? null) === folder)
        .filter(
          (entry) =>
            !needle ||
            entry.title.toLowerCase().includes(needle) ||
            entry.tags.some((tag) => tag.toLowerCase().includes(needle)),
        )
        .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt) || b.id.localeCompare(a.id))
        .slice(0, byFolder ? undefined : 100)
        .map(summary);
    },

    /** In einen Ordner legen; ändert weder Datum noch Fassung. */
    move: (id: string, folderId: string | null) =>
      transact(open, ['documents', 'folders', 'settings'], 'readwrite', async (transaction) => {
        if (
          folderId !== null &&
          !(await result(transaction.objectStore('folders').get(folderId)))
        ) {
          throw new ApiError(404, FOLDER_MESSAGES.notFound);
        }
        const store = transaction.objectStore('documents');
        const existing = (await result(store.get(id))) as DocumentRecord | undefined;
        if (!existing) throw new ApiError(404, NOT_FOUND);
        store.put({ ...existing, folderId });
        markChanged(transaction);
        return { folderId };
      }),

    save: (id: string, body: WorksheetDocument) =>
      transact(open, ['documents', 'settings'], 'readwrite', async (transaction) => {
        const store = transaction.objectStore('documents');
        const existing = (await result(store.get(id))) as DocumentRecord | undefined;
        if (!existing) throw new ApiError(404, NOT_FOUND);
        const entry = {
          ...record(id, body, existing.revision + 1),
          folderId: existing.folderId ?? null,
        };
        store.put(entry);
        markChanged(transaction);
        askPersistence();
        return entry;
      }),

    async copy(id: string): Promise<DocumentRecord> {
      const source = await get(id);
      const now = new Date().toISOString();
      return create({
        ...source.body,
        meta: {
          ...source.body.meta,
          title: `${source.body.meta.title} (Kopie)`,
          createdAt: now,
          updatedAt: now,
        },
      });
    },

    remove: (id: string) =>
      transact(open, ['documents', 'settings'], 'readwrite', async (transaction) => {
        const store = transaction.objectStore('documents');
        if (!(await result(store.get(id)))) throw new ApiError(404, NOT_FOUND);
        store.delete(id);
        markChanged(transaction);
      }),
  };
}
