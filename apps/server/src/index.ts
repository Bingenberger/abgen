import { loadConfig } from './config.js';
import { buildApp } from './app.js';
import { runMigrations } from './db/migrate.js';

const config = loadConfig();

async function main(): Promise<void> {
  if (process.env.RUN_MIGRATIONS === '1') {
    await runMigrations(config.DATABASE_URL);
  }
  const app = await buildApp({ config });
  await app.listen({ host: config.HOST, port: config.PORT });
}

main().catch((error: unknown) => {
  console.error('Server konnte nicht starten:', error);
  process.exit(1);
});
