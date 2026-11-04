import { loadConfig } from './config.js';
import { buildApp } from './app.js';

const config = loadConfig();

async function main(): Promise<void> {
  const app = await buildApp({ config });
  for (const signal of ['SIGTERM', 'SIGINT'] as const)
    process.once(signal, () => {
      void app
        .close()
        .then(() => process.exit(0))
        .catch(() => process.exit(1));
    });
  await app.listen({ host: config.HOST, port: config.PORT });
}

main().catch(() => {
  console.error('Server konnte nicht starten; Konfiguration und Datenbank prüfen.');
  process.exit(1);
});
