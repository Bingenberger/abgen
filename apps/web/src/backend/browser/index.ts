/**
 * HTML-Fassung ohne Server: Blätter, Vorlagen und Wörterbuch liegen in der Datenbank des
 * Browsers. Gewählt über `vite build --mode html` (siehe `backendAlias`).
 */
import type { Backend } from '../types.js';
import { assetStore } from './assets.js';
import { openDatabase } from './db.js';
import { createLocal } from './localApi.js';

let database: Promise<IDBDatabase> | null = null;
const open = () => {
  database ??= openDatabase().catch((error: unknown) => {
    database = null;
    throw error;
  });
  return database;
};

/** Noch nicht umgesetzt (folgt in den nächsten Arbeitsschritten). */
const later = (): never => {
  throw new Error('In der HTML-Fassung noch nicht verfügbar.');
};

const assets = assetStore(open);
const { api, backup } = createLocal(open, assets);

export const backend = {
  capabilities: {
    accounts: false,
    share: false,
    schoolLibrary: false,
    collaboration: false,
    phoneUpload: false,
    revisions: false,
    schoolGallery: false,
    pdfService: false,
    localBackup: true,
  },
  api,
  images: assets.images(),
  wordLists: { list: later, get: later },
  texts: later,
  personalDictionary: {
    load: async () => (await api.dictionary()).spelling,
    save: async (words) => {
      await api.saveDictionary({ spelling: words });
    },
  },
  backup,
  dictionaryFiles: async () => null,
  fontUrl: later,
} satisfies Backend;
