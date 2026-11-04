import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import type { Pool, PoolClient } from 'pg';
import { migrate } from 'drizzle-orm/node-postgres/migrator';
import { loadConfig } from '../config.js';
import { createDatabase } from './client.js';

const directory = fileURLToPath(new URL('../../drizzle/', import.meta.url));
export function migrationInventory(): { hash: string; createdAt: string }[] {
  const journal = JSON.parse(readFileSync(directory + 'meta/_journal.json', 'utf8')) as {
    entries: { tag: string; when: number }[];
  };
  return journal.entries.map((entry) => ({
    hash: createHash('sha256')
      .update(readFileSync(directory + entry.tag + '.sql'))
      .digest('hex'),
    createdAt: String(entry.when),
  }));
}
async function history(connection: Pool | PoolClient) {
  const table = await connection.query(
    "SELECT to_regclass('drizzle.__drizzle_migrations') AS name",
  );
  if (!table.rows[0]?.name) return [];
  const result = await connection.query<{ hash: string; created_at: string }>(
    'SELECT hash, created_at FROM drizzle.__drizzle_migrations ORDER BY created_at, id',
  );
  return result.rows;
}
export async function databaseReady(connection: Pool | PoolClient): Promise<boolean> {
  try {
    const actual = await history(connection);
    const expected = migrationInventory();
    return (
      actual.length === expected.length &&
      actual.every(
        (row, index) =>
          row.hash === expected[index]?.hash &&
          String(row.created_at) === expected[index]?.createdAt,
      )
    );
  } catch {
    return false;
  }
}
export async function runMigrations(databaseUrl: string): Promise<void> {
  const { db, pool } = createDatabase(databaseUrl);
  const lock = await pool.connect();
  try {
    await lock.query('SELECT pg_advisory_lock($1)', [76401984]);
    const actual = await history(lock);
    const expected = migrationInventory();
    if (
      actual.length > expected.length ||
      actual.some(
        (row, index) =>
          row.hash !== expected[index]?.hash ||
          String(row.created_at) !== expected[index]?.createdAt,
      )
    ) {
      throw new Error('Migration history mismatch');
    }
    if (actual.length === 0) {
      const tables = await lock.query(
        "SELECT count(*)::int AS count FROM pg_tables WHERE schemaname='public'",
      );
      if (tables.rows[0]?.count) throw new Error('Existing schema needs reviewed adoption');
    }
    await migrate(db, { migrationsFolder: directory });
    if (!(await databaseReady(lock))) throw new Error('Migration verification failed');
  } finally {
    await lock.query('SELECT pg_advisory_unlock($1)', [76401984]).catch(() => undefined);
    lock.release();
    await pool.end();
  }
}
const isMain = process.argv[1] && import.meta.url === 'file://' + process.argv[1];
if (isMain) {
  runMigrations(loadConfig().DATABASE_URL)
    .then(() => console.info('Explicit database migration verified; no accounts created.'))
    .catch(() => {
      console.error('Migration failed; history and schema require review.');
      process.exitCode = 1;
    });
}
