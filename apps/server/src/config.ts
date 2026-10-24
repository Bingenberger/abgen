import { z } from 'zod';

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  HOST: z.string().default('0.0.0.0'),
  PORT: z.coerce.number().int().min(1).max(65535).default(3000),
  /** Verbindung zur PostgreSQL-Datenbank. */
  DATABASE_URL: z.string().default('postgres://abgen:abgen@localhost:5432/abgen'),
  /** Verzeichnis für Asset-Dateien, adressiert per SHA-256. */
  ASSET_DIR: z.string().default('./data/assets'),
  /** Adresse des PDF-Dienstes (eigener Container mit Chromium). */
  PDF_SERVICE_URL: z.string().default('http://127.0.0.1:3001'),
  /** Adresse, unter der der Editor erreichbar ist; vom PDF-Dienst geladen. */
  WEB_ORIGIN: z.string().default('http://127.0.0.1:5173'),
  LOG_LEVEL: z.enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace']).default('info'),
});

export type Config = z.infer<typeof envSchema>;

export class ConfigError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ConfigError';
  }
}

/** Liest und prüft die Umgebungsvariablen (siehe .env.example). */
export function loadConfig(env: NodeJS.ProcessEnv = process.env): Config {
  const result = envSchema.safeParse(env);
  if (!result.success) {
    const details = result.error.issues
      .map((issue) => `  • ${issue.path.join('.')}: ${issue.message}`)
      .join('\n');
    throw new ConfigError(`Konfiguration ist unvollständig:\n${details}`);
  }
  return result.data;
}
