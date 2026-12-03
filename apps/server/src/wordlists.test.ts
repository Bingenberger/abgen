import { initialAccount } from './testing/fixtures.js';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { FastifyInstance } from 'fastify';
import { buildApp } from './app.js';
import { loadConfig } from './config.js';
import { createMemoryStorage, type Storage } from './repositories/index.js';
import { SESSION_COOKIE } from './auth/session.js';

let app: FastifyInstance;
let storage: Storage;
let cookie: string;
/** Antworten der Bilddienste je Suchwort: Liste der Treffer-IDs oder Fehler. */
let bildwort: Record<string, string[] | 'fehler'>;
let arasaac: Record<string, number[] | 'fehler'>;

const request = (method: 'GET' | 'POST', url: string, payload?: unknown, signedIn = true) =>
  app.inject({
    headers: { 'X-Abgen-Request': '1' },
    method,
    url,
    ...(payload ? { payload } : {}),
    ...(signedIn ? { cookies: { [SESSION_COOKIE]: cookie } } : {}),
  });

beforeEach(async () => {
  bildwort = {};
  arasaac = {};
  vi.stubGlobal(
    'fetch',
    vi.fn(async (input: string | URL | Request) => {
      const url = new URL(String(input));
      if (url.host === 'symbole.urff.app') {
        const found = bildwort[url.searchParams.get('q') ?? ''] ?? [];
        if (found === 'fehler') return new Response('kaputt', { status: 500 });
        return new Response(
          JSON.stringify({
            items: found.map((id) => ({
              id,
              label: id,
              svgUrl: `https://symbole.urff.app/files/${id}.svg`,
            })),
          }),
        );
      }
      if (url.host === 'api.arasaac.org') {
        const word = decodeURIComponent(url.pathname.split('/').at(-1) ?? '');
        const found = arasaac[word] ?? [];
        if (found === 'fehler') return new Response('kaputt', { status: 500 });
        if (!found.length) return new Response('[]', { status: 404 });
        return new Response(JSON.stringify(found.map((id) => ({ _id: id, keywords: [] }))));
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

describe('Wortlisten', () => {
  it('nennt die eingebauten Listen ohne Wörter', async () => {
    const response = await request('GET', '/api/wordlists');
    expect(response.statusCode).toBe(200);
    const { lists } = response.json() as {
      lists: { id: string; count: number; words?: unknown }[];
    };
    expect(lists.find((list) => list.id === 'nrw')).toMatchObject({ count: 533 });
    expect(lists.every((list) => list.words === undefined)).toBe(true);
    expect(lists.at(-1)!.id).toBe('abgen');
  });

  it('liefert eine Liste mit Wörtern, unbekannte: 404', async () => {
    const response = await request('GET', '/api/wordlists/nrw');
    expect(response.statusCode).toBe(200);
    const { list } = response.json() as { list: { words: { word: string }[] } };
    expect(list.words).toHaveLength(533);
    expect((await request('GET', '/api/wordlists/xx')).statusCode).toBe(404);
  });

  it('nur für angemeldete Lehrkräfte', async () => {
    expect((await request('GET', '/api/wordlists', undefined, false)).statusCode).toBe(401);
    expect((await request('GET', '/api/wordlists/nrw', undefined, false)).statusCode).toBe(401);
    expect(
      (await request('POST', '/api/images/first', { words: ['Hund'] }, false)).statusCode,
    ).toBe(401);
  });
});

describe('Erstes Bild je Wort', () => {
  type First = { word: string; source: string | null; image: { id: string } | null };
  const first = async (words: string[], sources?: string[]) => {
    const response = await request('POST', '/api/images/first', {
      words,
      ...(sources ? { sources } : {}),
    });
    return { status: response.statusCode, items: (response.json() as { items: First[] }).items };
  };

  it('BildWort zuerst, sonst ARASAAC, sonst kein Bild – Reihenfolge bleibt', async () => {
    bildwort = { Hund: ['hund-1', 'hund-2'] };
    arasaac = { Hund: [1], Katze: [2] };
    const { status, items } = await first(['Hund', 'Katze', 'Quark']);
    expect(status).toBe(200);
    expect(items.map((item) => [item.word, item.source, item.image?.id ?? null])).toEqual([
      ['Hund', 'bildwort', 'hund-1'],
      ['Katze', 'arasaac', '2'],
      ['Quark', null, null],
    ]);
  });

  it('ein Dienst gestört: andere Wörter und andere Quelle trotzdem', async () => {
    bildwort = { Hund: 'fehler', Maus: ['maus'] };
    arasaac = { Hund: [5] };
    const { items } = await first(['Hund', 'Maus']);
    expect(items.map((item) => item.source)).toEqual(['arasaac', 'bildwort']);
  });

  it('Quellen wählbar', async () => {
    bildwort = { Hund: ['hund-1'] };
    arasaac = { Hund: [1] };
    const { items } = await first(['Hund'], ['arasaac']);
    expect(items[0]!.source).toBe('arasaac');
  });

  it('höchstens 40 Wörter, keine leeren', async () => {
    const many = Array.from({ length: 41 }, (_, i) => `Wort${i}`);
    expect((await first(many)).status).toBe(400);
    expect((await first([])).status).toBe(400);
    expect((await first(['  '])).status).toBe(400);
  });
});
