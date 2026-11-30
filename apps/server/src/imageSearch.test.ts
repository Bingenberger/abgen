import { initialAccount } from './testing/fixtures.js';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { FastifyInstance } from 'fastify';
import { buildApp } from './app.js';
import { loadConfig } from './config.js';
import { createMemoryStorage, type Storage } from './repositories/index.js';
import { SESSION_COOKIE } from './auth/session.js';

const PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAQAAAAECAYAAACESFdYAAAAFUlEQVR4nGNkYPjPgAQYGZAAVgYAHkAC/mPLaFAAAAAASUVORK5CYII=',
  'base64',
);

let app: FastifyInstance;
let storage: Storage;
let cookie: string;

const request = (method: 'GET' | 'POST', url: string, payload?: unknown, signedIn = true) =>
  app.inject({
    headers: { 'X-Abgen-Request': '1' },
    method,
    url,
    ...(payload ? { payload } : {}),
    ...(signedIn ? { cookies: { [SESSION_COOKIE]: cookie } } : {}),
  });

beforeEach(async () => {
  vi.stubGlobal(
    'fetch',
    vi.fn(async (input: string | URL | Request) => {
      const url = String(input);
      if (url.startsWith('https://api.arasaac.org/')) {
        return new Response(JSON.stringify([{ _id: 7202, keywords: [{ keyword: 'Hund' }] }]));
      }
      if (url.startsWith('https://static.arasaac.org/')) {
        return new Response(PNG, { headers: { 'Content-Type': 'image/png' } });
      }
      throw new Error(`unerwartet: ${url}`);
    }),
  );
  storage = createMemoryStorage();
  app = await buildApp({
    config: loadConfig({ NODE_ENV: 'test', LOG_LEVEL: 'fatal', STORAGE: 'memory' }),
    storage,
  });
  const registered = await initialAccount(app, storage, {
    email: 'a@b.example',
    password: 'Arbeitsblatt-2026',
    displayName: 'A',
  });
  cookie = registered.cookies.find((entry) => entry.name === SESSION_COOKIE)!.value;
});

afterEach(async () => {
  vi.unstubAllGlobals();
  await app.close();
  await storage.close();
});

describe('Bildsuche', () => {
  it('sucht in ARASAAC', async () => {
    const response = await request('GET', '/api/images/search?source=arasaac&q=Hund');
    expect(response.statusCode).toBe(200);
    const body = response.json() as { items: { id: string; thumb: string }[] };
    expect(body.items[0]).toMatchObject({ id: '7202' });
  });

  it('nur für angemeldete Lehrkräfte', async () => {
    const response = await request(
      'GET',
      '/api/images/search?source=arasaac&q=Hund',
      undefined,
      false,
    );
    expect(response.statusCode).toBe(401);
  });

  it('übernimmt ein Bild mit der Lizenz der Quelle ins Bildlager', async () => {
    const response = await request('POST', '/api/images/import', {
      source: 'arasaac',
      id: '7202',
      title: 'Hund',
      url: 'https://static.arasaac.org/pictograms/7202/7202_500.png',
      // Vom Browser geschickte Lizenzangaben zählen nicht.
      license: { spdx: 'own', attributionRequired: false },
    });
    expect(response.statusCode).toBe(201);
    const { asset } = response.json() as {
      asset: {
        meta: { name: string; tags: string[] };
        license: { spdx: string; attributionText: string };
      };
    };
    expect(asset.meta.name).toBe('Hund');
    expect(asset.meta.tags).toContain('arasaac');
    expect(asset.license.spdx).toBe('CC-BY-NC-SA-4.0');
    expect(asset.license.attributionText).toContain('ARASAAC');
  });

  it('liefert Vorschaubilder über den eigenen Server', async () => {
    const url = encodeURIComponent('https://static.arasaac.org/pictograms/7202/7202_300.png');
    const response = await request('GET', `/api/images/preview?source=arasaac&url=${url}`);
    expect(response.statusCode).toBe(200);
    expect(response.headers['content-type']).toBe('image/png');
    expect(response.headers['cache-control']).toContain('max-age');
    const foreign = encodeURIComponent('http://127.0.0.1:3000/api/health');
    expect(
      (await request('GET', `/api/images/preview?source=arasaac&url=${foreign}`)).statusCode,
    ).toBe(400);
  });

  it('lädt keine fremden Adressen', async () => {
    const response = await request('POST', '/api/images/import', {
      source: 'arasaac',
      id: '1',
      title: 'x',
      url: 'http://127.0.0.1:3000/api/health',
    });
    expect(response.statusCode).toBe(400);
  });
});
