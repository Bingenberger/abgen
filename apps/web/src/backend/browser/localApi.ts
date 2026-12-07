/**
 * Die abgen-API der HTML-Fassung: dieselben Aufrufe wie die Server-Fassung, gespeichert in
 * der Datenbank des Browsers. Was es ohne Server nicht gibt, meldet 501; die Oberfläche
 * blendet es über `capabilities` aus.
 */
import { exchangeFileName, importedDocument, type WorksheetDocument } from '@abgen/model';
import { ApiError, type ApiUser } from '../../api/types.js';
import type { Api, BackupAccess } from '../types.js';
import { backupAccess } from './backup.js';
import { assetStore, type AssetStore } from './assets.js';
import { type OpenDatabase } from './db.js';
import { dictionaryStore } from './dictionary.js';
import { documentStore, validDocument } from './documents.js';
import { folderStore } from './folders.js';
import { packDocument, unpackDocument } from './exchange.js';
import { templateStore } from './templates.js';

/** Das einzige Konto der HTML-Fassung. */
export const LOCAL_USER: ApiUser = {
  id: 'lokal',
  email: '',
  displayName: 'Ich',
  role: 'teacher',
  mustChangePassword: false,
  active: true,
};

export const NOT_AVAILABLE = 'In der HTML-Fassung nicht verfügbar.';

const unavailable = (): Promise<never> => Promise.reject(new ApiError(501, NOT_AVAILABLE));

/** Bildadressen eines Blattes bereitlegen, bevor die Oberfläche es zeichnet. */
async function withImages(assets: AssetStore, document: WorksheetDocument) {
  await assets.ensureUrls(Object.values(document.assets).map((asset) => asset.hash));
  return document;
}

export function createLocalApi(open: OpenDatabase, assets: AssetStore = assetStore(open)): Api {
  return createLocal(open, assets).api;
}

/** API und Sicherung der HTML-Fassung über derselben Datenbank. */
export function createLocal(
  open: OpenDatabase,
  assets: AssetStore = assetStore(open),
): { api: Api; backup: BackupAccess } {
  const documents = documentStore(open);
  const folders = folderStore(open);
  const templates = templateStore(open, LOCAL_USER.id);
  const dictionary = dictionaryStore(open);
  const saved = (entry: { id: string; revision: number; updatedAt: string }) => ({
    id: entry.id,
    revision: entry.revision,
    updatedAt: entry.updatedAt,
  });

  const api: Api = {
    authState: async () => ({ needsFirstAccount: false, registrationOpen: false }),
    me: async () => ({ user: LOCAL_USER }),
    login: unavailable,
    register: unavailable,
    logout: async () => ({ ok: true as const }),
    changePassword: unavailable,
    listUsers: unavailable,
    createUser: unavailable,
    updateUser: unavailable,
    resetPassword: unavailable,

    listDocuments: async (query, folder) => ({ documents: await documents.list(query, folder) }),
    createDocument: async (document) => saved(await documents.create(validDocument(document))),
    getDocument: async (id) => {
      const entry = await documents.get(id);
      return { ...saved(entry), document: await withImages(assets, entry.body) };
    },
    saveDocument: async (id, document) => saved(await documents.save(id, validDocument(document))),
    schoolDocuments: unavailable,
    setSchoolShare: unavailable,
    listFolders: async () => ({ folders: await folders.list() }),
    createFolder: async (name, parentId) => ({ folder: await folders.create(name, parentId) }),
    updateFolder: async (id, patch) => ({ folder: await folders.update(id, patch) }),
    deleteFolder: async (id) => {
      await folders.remove(id);
      return { ok: true as const };
    },
    moveDocument: (id, folderId) => documents.move(id, folderId),
    schoolFolders: unavailable,
    createSchoolFolder: unavailable,
    updateSchoolFolder: unavailable,
    deleteSchoolFolder: unavailable,
    copyDocument: async (id) => {
      const entry = await documents.copy(id);
      return { id: entry.id, title: entry.title };
    },
    deleteDocument: async (id) => {
      await documents.remove(id);
      return { ok: true as const };
    },

    printPdf: unavailable,
    exportDocument: async (id) => {
      const entry = await documents.get(id);
      const bytes = await packDocument(assets, entry.title, entry.body);
      return {
        blob: new Blob([bytes], { type: 'application/zip' }),
        fileName: exchangeFileName(entry.title),
      };
    },
    importDocument: async (file) => {
      const document = await unpackDocument(assets, new Uint8Array(await file.arrayBuffer()));
      const entry = await documents.create(importedDocument(document, LOCAL_USER.id));
      return { id: entry.id, title: entry.title };
    },

    templates: () => templates.list(),
    saveTemplate: async (input) => templates.save(input),
    deleteTemplate: (id) => templates.remove(id),
    setTemplateFavorite: (id, favorite) => templates.setFavorite(id, favorite),
    setDefaultTemplate: (templateId) => templates.setDefault(templateId),
    templateDocument: async (templateId) => ({
      document: await withImages(assets, await templates.build(templateId)),
    }),
    createFromTemplate: async (templateId, title) =>
      saved(await documents.create(await templates.build(templateId, title))),

    dictionary: () => dictionary.get(),
    saveDictionary: (patch) => dictionary.save(patch),

    shares: unavailable,
    createShare: unavailable,
    deleteShare: unavailable,
    revisions: unavailable,
    restoreRevision: unavailable,
  };

  return {
    api,
    backup: backupAccess({
      open,
      assets,
      documents,
      folders,
      templates,
      dictionary,
      authorId: LOCAL_USER.id,
    }),
  };
}
