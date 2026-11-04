import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { FastifyInstance } from 'fastify';
import { buildApp } from './app.js';
import { createMemoryStorage } from './repositories/index.js';
import { loadConfig, ConfigError } from './config.js';
import { buildPdfService } from './pdf/service.js';

const config = loadConfig({ NODE_ENV: 'test', LOG_LEVEL: 'fatal', STORAGE: 'memory' });

/** Speicher, dessen Verbindungstest fehlschlägt. */
function brokenStorage() {
  const storage = createMemoryStorage();
  return { ...storage, ping: async () => false };
}

describe('API', () => {
  let app: FastifyInstance;

  beforeAll(async () => {
    // Ohne Speicher: /api/health muss trotzdem antworten.
    app = await buildApp({ config, storage: brokenStorage() });
  });

  afterAll(async () => {
    await app.close();
  });

  it('meldet den Zustand, auch ohne Datenbank', async () => {
    const response = await app.inject({
      headers: { 'X-Abgen-Request': '1' },
      method: 'GET',
      url: '/api/health',
    });
    expect(response.statusCode).toBe(200);
    expect(response.json()).toEqual({
      status: 'degraded',
      version: '0.1.0',
      database: 'nicht erreichbar',
    });
  });

  it('liefert die Schrift-Allowlist mit Lizenzangaben', async () => {
    const response = await app.inject({
      headers: { 'X-Abgen-Request': '1' },
      method: 'GET',
      url: '/api/fonts',
    });
    expect(response.statusCode).toBe(200);
    const body = response.json() as {
      available: { id: string; license: { spdx: string } }[];
      pending: { id: string; reason: string }[];
    };
    expect(body.available.map((font) => font.id)).toContain('andika');
    expect(body.available.every((font) => font.license.spdx.length > 0)).toBe(true);
    expect(body.pending.map((font) => font.id)).toContain('gruschudru-basic');
  });

  it('antwortet auf unbekannte Adressen auf Deutsch', async () => {
    const response = await app.inject({
      headers: { 'X-Abgen-Request': '1' },
      method: 'GET',
      url: '/api/gibtsnicht',
    });
    expect(response.statusCode).toBe(404);
    expect(response.json()).toMatchObject({ error: 'Nicht gefunden' });
  });
});

describe('Konfiguration', () => {
  it('setzt Vorgabewerte', () => {
    expect(loadConfig({ STORAGE: 'memory' }).PORT).toBe(3000);
  });

  it('meldet falsche Werte verständlich', () => {
    expect(() => loadConfig({ PORT: 'abc' })).toThrow(ConfigError);
    expect(() => loadConfig({ LOG_LEVEL: 'laut' })).toThrow(/Konfiguration ist unvollständig/);
  });
});

describe('PDF-Dienst', () => {
  it('meldet seinen Zustand und prüft die Anfrage', async () => {
    const app = await buildPdfService(config);
    const health = await app.inject({
      headers: { 'X-Abgen-Request': '1' },
      method: 'GET',
      url: '/health',
    });
    // Chromium startet erst beim ersten Auftrag.
    expect(health.json()).toMatchObject({ status: 'ok', renderer: 'chromium', ready: false });

    // Ohne Token darf nichts gerendert werden.
    const invalid = await app.inject({
      headers: { 'X-Abgen-Request': '1' },
      method: 'POST',
      url: '/render',
      payload: { documentId: 'doc-01' },
    });
    expect(invalid.statusCode).toBe(400);
    expect(invalid.json()).toMatchObject({ error: 'Ungültige Anfrage' });

    const empty = await app.inject({
      headers: { 'X-Abgen-Request': '1' },
      method: 'POST',
      url: '/render',
      payload: {},
    });
    expect(empty.statusCode).toBe(400);
    await app.close();
  });
});
