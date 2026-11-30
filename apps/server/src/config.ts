import { privateValue } from './platform/private.js';
import { z } from 'zod';

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  HOST: z.string().default('0.0.0.0'),
  PORT: z.coerce.number().int().min(1).max(65535).default(3000),
  /** `postgres` im Betrieb, `memory` zum Ausprobieren und für Tests. */
  STORAGE: z.enum(['postgres', 'memory']).default('postgres'),
  /** Verbindung zur PostgreSQL-Datenbank. */
  DATABASE_URL: z.string().default(''),
  /** Verzeichnis für Asset-Dateien, adressiert per SHA-256. */
  ASSET_DIR: z.string().default('./data/assets'),
  /** Adresse des PDF-Dienstes (eigener Container mit Chromium). */
  PDF_SERVICE_URL: z.string().default('http://127.0.0.1:3001'),
  /** Adresse, unter der der Editor erreichbar ist; vom PDF-Dienst geladen. */
  WEB_ORIGIN: z.string().default('http://127.0.0.1:5173'),
  INTERNAL_WEB_ORIGIN: z.string().default(''),
  LOG_LEVEL: z.enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace']).default('info'),
  /** Schulgalerie für die Bildsuche (JSON-API v1); leer schaltet sie ab. */
  GALLERY_ORIGIN: z.string().default('https://bilder.gsndk.de'),
  /** Datei mit dem Zugangsschlüssel einer nicht öffentlichen Galerie (optional). */
  GALLERY_TOKEN_FILE: z.string().default(''),
  /** Cookies nur über HTTPS senden (im Betrieb hinter nginx: true). */
  COOKIE_SECURE: z
    .union([z.boolean(), z.enum(['true', 'false'])])
    .default(false)
    .transform((value) => value === true || value === 'true'),
  /** Registrierung nach persönlicher lokaler Ersteinrichtung ausdrücklich öffnen. */
  ALLOW_REGISTRATION: z
    .union([z.boolean(), z.enum(['true', 'false'])])
    .default(false)
    .transform((value) => value === true || value === 'true'),
});

export type Config = z.infer<typeof envSchema>;

export class ConfigError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ConfigError';
  }
}

/** Liest und prüft die Umgebungsvariablen (siehe .env.example). */
export function loadConfig(
  env: NodeJS.ProcessEnv = process.env,
  role: 'server' | 'pdf' = 'server',
): Config {
  const projected = {
    ...env,
    DATABASE_URL: role === 'server' ? privateValue(env, 'DATABASE_URL') : '',
  };
  const result = envSchema.safeParse(projected);
  if (!result.success) {
    const details = result.error.issues
      .map((issue) => `  • ${issue.path.join('.')}: ${issue.message}`)
      .join('\n');
    throw new ConfigError(`Konfiguration ist unvollständig:\n${details}`);
  }
  if (role === 'server' && result.data.STORAGE === 'postgres' && !result.data.DATABASE_URL)
    throw new ConfigError('DATABASE_URL or DATABASE_URL_FILE required for PostgreSQL');
  const origin = new URL(result.data.WEB_ORIGIN);
  if (!['http:', 'https:'].includes(origin.protocol) || origin.origin !== result.data.WEB_ORIGIN)
    throw new ConfigError('WEB_ORIGIN must be an HTTP(S) origin without trailing path');
  return result.data;
}
