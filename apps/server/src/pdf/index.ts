import { loadConfig } from '../config.js';
import { buildPdfService } from './service.js';

const config = loadConfig();

buildPdfService(config)
  .then((app) => app.listen({ host: config.HOST, port: config.PORT }))
  .catch((error: unknown) => {
    console.error('PDF-Dienst konnte nicht starten:', error);
    process.exit(1);
  });
