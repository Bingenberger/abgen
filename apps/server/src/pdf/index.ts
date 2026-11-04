import { loadConfig } from '../config.js';
import { buildPdfService } from './service.js';

const config = loadConfig(process.env, 'pdf');

buildPdfService(config)
  .then((app) => {
    for (const signal of ['SIGTERM', 'SIGINT'] as const)
      process.once(signal, () => {
        void app
          .close()
          .then(() => process.exit(0))
          .catch(() => process.exit(1));
      });
    return app.listen({ host: config.HOST, port: config.PORT });
  })
  .catch(() => {
    console.error('PDF-Dienst konnte nicht starten; Konfiguration prüfen.');
    process.exit(1);
  });
