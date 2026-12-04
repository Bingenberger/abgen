import 'fake-indexeddb/auto';
import { assetStore } from './assets.js';
import { createLocal } from './localApi.js';
import { openDatabase } from './db.js';

let counter = 0;

/**
 * Frische, leere Datenbank je Test – oder mit `name` dieselbe Datenbank in einer neuen
 * „Sitzung“ (wie nach dem Neuladen der Seite).
 */
export function freshApi(
  name = `abgen-test-${++counter}-${Math.random().toString(36).slice(2)}`,
  fetchImpl?: typeof fetch,
) {
  const open = () => openDatabase(name);
  const assets = assetStore(open);
  const { api, backup } = createLocal(open, assets);
  return { name, open, assets, images: assets.images(fetchImpl), api, backup };
}
