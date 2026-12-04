import 'fake-indexeddb/auto';
import { createLocalApi } from './localApi.js';
import { openDatabase } from './db.js';

let counter = 0;

/** Frische, leere Datenbank je Test. */
export function freshApi() {
  const name = `abgen-test-${++counter}-${Math.random().toString(36).slice(2)}`;
  const open = () => openDatabase(name);
  return { api: createLocalApi(open), open };
}
