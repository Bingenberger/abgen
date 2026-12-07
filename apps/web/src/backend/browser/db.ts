/**
 * Speicher der HTML-Fassung: eine IndexedDB im Browser.
 *
 * - `documents`: Blätter (Schlüssel `id`)
 * - `assets`: Bilddateien (Schlüssel `hash`, SHA-256)
 * - `templates`: eigene Vorlagen (Schlüssel `id`)
 * - `folders`: eigene Ordner (Schlüssel `id`; seit Version 2)
 * - `settings`: einzelne Werte unter festen Namen (Wörterbuch, Favoriten, Sicherung …)
 */
import { ApiError } from '../../api/types.js';

export const DATABASE_NAME = 'abgen';
const VERSION = 2;

export type StoreName = 'documents' | 'assets' | 'templates' | 'settings' | 'folders';

/** Öffnet die Datenbank des Browsers. */
export type OpenDatabase = () => Promise<IDBDatabase>;

export function openDatabase(name: string = DATABASE_NAME): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new ApiError(503, STORAGE_UNAVAILABLE));
      return;
    }
    const request = indexedDB.open(name, VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains('documents')) {
        db.createObjectStore('documents', { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains('assets'))
        db.createObjectStore('assets', { keyPath: 'hash' });
      if (!db.objectStoreNames.contains('templates')) {
        db.createObjectStore('templates', { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains('settings')) db.createObjectStore('settings');
      if (!db.objectStoreNames.contains('folders')) {
        db.createObjectStore('folders', { keyPath: 'id' });
      }
    };
    request.onsuccess = () => {
      const db = request.result;
      // Eine neuere Fassung in einem anderen Tab will die Datenbank umbauen: Platz machen.
      db.onversionchange = () => db.close();
      resolve(db);
    };
    request.onerror = () => reject(storageError(request.error));
    request.onblocked = () => reject(new ApiError(503, STORAGE_BLOCKED));
  });
}

export const STORAGE_BLOCKED =
  'abgen ist noch in einem anderen Tab geöffnet. Schließe die anderen Tabs und lade diese Seite neu.';
export const STORAGE_FULL =
  'Der Speicher des Browsers ist voll. Sichere deine Blätter und lösche alte.';
export const STORAGE_UNAVAILABLE =
  'Dieser Browser erlaubt hier keinen Speicher (etwa im privaten Fenster). Deine Blätter lassen sich so nicht sichern.';

/** Fehler der Datenbank in eine verständliche Meldung übersetzen. */
export function storageError(cause: unknown): Error {
  if (cause instanceof ApiError) return cause;
  if (cause instanceof DOMException && cause.name === 'QuotaExceededError') {
    return new ApiError(507, STORAGE_FULL);
  }
  if (cause instanceof DOMException && cause.name === 'InvalidStateError') {
    return new ApiError(503, STORAGE_UNAVAILABLE);
  }
  return cause instanceof Error
    ? cause
    : new Error('Der Speicher des Browsers meldet einen Fehler.');
}

/** Ergebnis einer einzelnen Anfrage. */
export function result<T>(request: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(storageError(request.error));
  });
}

/**
 * Arbeit in **einer** Transaktion: Entweder gilt alles oder nichts. `work` darf nur auf
 * Anfragen dieser Transaktion warten, sonst schließt der Browser sie vorzeitig.
 */
export async function transact<T>(
  open: OpenDatabase,
  stores: StoreName[],
  mode: IDBTransactionMode,
  work: (transaction: IDBTransaction) => Promise<T>,
): Promise<T> {
  const db = await open();
  let transaction: IDBTransaction;
  try {
    transaction = db.transaction(stores, mode);
  } catch (cause) {
    throw storageError(cause);
  }
  const finished = new Promise<void>((resolve, reject) => {
    transaction.oncomplete = () => resolve();
    transaction.onerror = () => reject(storageError(transaction.error));
    transaction.onabort = () => reject(storageError(transaction.error));
  });
  let value: T;
  try {
    value = await work(transaction);
  } catch (cause) {
    try {
      transaction.abort();
    } catch {
      // schon beendet
    }
    finished.catch(() => undefined);
    throw storageError(cause);
  }
  await finished;
  return value;
}

/** Einzelner Wert aus `settings`. */
export async function readSetting<T>(
  transaction: IDBTransaction,
  key: string,
  fallback: T,
): Promise<T> {
  const value = (await result(transaction.objectStore('settings').get(key))) as T | undefined;
  return value === undefined ? fallback : value;
}

export function writeSetting(transaction: IDBTransaction, key: string, value: unknown): void {
  transaction.objectStore('settings').put(value, key);
}

/** Jede Änderung merkt sich, dass die letzte Sicherung veraltet ist. */
export function markChanged(transaction: IDBTransaction): void {
  writeSetting(transaction, 'changedSinceBackup', true);
}
