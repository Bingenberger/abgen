import type { Config } from '../config.js';
import { createMemoryStorage } from './memory.js';
import { createPostgresStorage } from './postgres.js';
import type { Storage } from './types.js';

export * from './types.js';
export { createMemoryStorage } from './memory.js';
export { createPostgresStorage } from './postgres.js';

/** Speicher nach Konfiguration: PostgreSQL im Betrieb, Arbeitsspeicher für Tests. */
export function createStorage(config: Config): Storage {
  return config.STORAGE === 'memory'
    ? createMemoryStorage()
    : createPostgresStorage(config.DATABASE_URL);
}
