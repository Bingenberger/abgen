/** Eigene Ordner in der Browser-Datenbank – Regeln wie die Server-Routen `/api/folders`. */
import {
  cleanFolderName,
  FOLDER_MESSAGES,
  newId,
  placementProblem,
  type FolderNode,
} from '@abgen/model';
import { ApiError, type FolderPatch, type FolderSummary } from '../../api/types.js';
import { markChanged, result, transact, type OpenDatabase } from './db.js';
import type { DocumentRecord } from './documents.js';

export interface FolderRecord extends FolderNode {
  createdAt: string;
}

/** Status für eine Regelverletzung: unbekannter Ordner → 404, sonst 400. */
const fail = (problem: string) =>
  new ApiError(problem === FOLDER_MESSAGES.notFound ? 404 : 400, problem);

const allFolders = (transaction: IDBTransaction) =>
  result(transaction.objectStore('folders').getAll() as IDBRequest<FolderRecord[]>);

const allDocuments = (transaction: IDBTransaction) =>
  result(transaction.objectStore('documents').getAll() as IDBRequest<DocumentRecord[]>);

function summarize(folder: FolderRecord, documents: DocumentRecord[]): FolderSummary {
  return {
    id: folder.id,
    parentId: folder.parentId,
    name: folder.name,
    documentCount: documents.filter((entry) => entry.folderId === folder.id).length,
  };
}

export function folderStore(open: OpenDatabase) {
  return {
    list: () =>
      transact(open, ['folders', 'documents'], 'readonly', async (transaction) => {
        const documents = await allDocuments(transaction);
        return (await allFolders(transaction)).map((folder) => summarize(folder, documents));
      }),

    /** Alle Ordner ohne Zählung (Sicherung). */
    all: () => transact(open, ['folders'], 'readonly', allFolders),

    create: (name: string, parentId: string | null) =>
      transact(open, ['folders', 'settings'], 'readwrite', async (transaction) => {
        const problem = placementProblem(await allFolders(transaction), { name, parentId });
        if (problem) throw fail(problem);
        const folder: FolderRecord = {
          id: newId(),
          parentId,
          name: (cleanFolderName(name) as { name: string }).name,
          createdAt: new Date().toISOString(),
        };
        transaction.objectStore('folders').put(folder);
        markChanged(transaction);
        return summarize(folder, []);
      }),

    update: (id: string, patch: FolderPatch) =>
      transact(open, ['folders', 'documents', 'settings'], 'readwrite', async (transaction) => {
        const folders = await allFolders(transaction);
        const existing = folders.find((folder) => folder.id === id);
        if (!existing) throw fail(FOLDER_MESSAGES.notFound);
        const change = {
          id,
          name: patch.name ?? existing.name,
          parentId: patch.parentId === undefined ? existing.parentId : patch.parentId,
        };
        const problem = placementProblem(folders, change);
        if (problem) throw fail(problem);
        const folder: FolderRecord = {
          ...existing,
          parentId: change.parentId,
          name: (cleanFolderName(change.name) as { name: string }).name,
        };
        transaction.objectStore('folders').put(folder);
        markChanged(transaction);
        return summarize(folder, await allDocuments(transaction));
      }),

    remove: (id: string) =>
      transact(open, ['folders', 'documents', 'settings'], 'readwrite', async (transaction) => {
        const folders = await allFolders(transaction);
        if (!folders.some((folder) => folder.id === id)) throw fail(FOLDER_MESSAGES.notFound);
        const used =
          folders.some((folder) => folder.parentId === id) ||
          (await allDocuments(transaction)).some((entry) => entry.folderId === id);
        if (used) throw new ApiError(409, FOLDER_MESSAGES.notEmpty);
        transaction.objectStore('folders').delete(id);
        markChanged(transaction);
      }),
  };
}

export type FolderStore = ReturnType<typeof folderStore>;
