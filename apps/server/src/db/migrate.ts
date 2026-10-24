import { fileURLToPath } from 'node:url';
import { migrate } from 'drizzle-orm/node-postgres/migrator';
import { loadConfig } from '../config.js';
import { createDatabase } from './client.js';

/** Spielt die Migrationen aus `drizzle/` ein (Container-Start und `pnpm db:migrate`). */
export async function runMigrations(databaseUrl: string): Promise<void> {
  const { db, pool } = createDatabase(databaseUrl);
  try {
    await migrate(db, {
      migrationsFolder: fileURLToPath(new URL('../../drizzle', import.meta.url)),
    });
  } finally {
    await pool.end();
  }
}

const isMain = process.argv[1] && import.meta.url === `file://${process.argv[1]}`;
if (isMain) {
  const config = loadConfig();
  runMigrations(config.DATABASE_URL)
    .then(() => {
      console.info('Datenbankmigrationen abgeschlossen.');
    })
    .catch((error: unknown) => {
      console.error('Migration fehlgeschlagen:', error);
      process.exit(1);
    });
}
