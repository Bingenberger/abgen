/**
 * HTML-Fassung ohne Server: Blätter, Vorlagen und Wörterbuch liegen in der Datenbank des
 * Browsers. Gewählt über `vite build --mode html` (siehe `backendAlias`).
 */
import type { Backend } from '../types.js';
import { openDatabase } from './db.js';
import { createLocalApi } from './localApi.js';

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

const api = createLocalApi(open);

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
  images: {
    assetUrl: () => undefined,
    upload: later,
    search: later,
    previewUrl: later,
    importFound: later,
    firstImages: later,
  },
  wordLists: { list: later, get: later },
  texts: later,
  personalDictionary: {
    load: async () => (await api.dictionary()).spelling,
    save: async (words) => {
      await api.saveDictionary({ spelling: words });
    },
  },
  dictionaryFiles: async () => null,
  fontUrl: later,
} satisfies Backend;
