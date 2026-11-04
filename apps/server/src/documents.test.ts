import { initialAccount } from './testing/fixtures.js';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { FastifyInstance } from 'fastify';
import { createDocument, exampleDocument, type WorksheetDocument } from '@abgen/model';
import { buildApp } from './app.js';
import { loadConfig } from './config.js';
import { createMemoryStorage, type Storage } from './repositories/index.js';
import { SESSION_COOKIE } from './auth/session.js';

const config = loadConfig({ NODE_ENV: 'test', LOG_LEVEL: 'fatal', STORAGE: 'memory' });

let app: FastifyInstance;
let storage: Storage;
let cookie: string;

const auth = () => ({ cookies: { [SESSION_COOKIE]: cookie } });

async function createRemote(document: WorksheetDocument) {
  const response = await app.inject({
    headers: { 'X-Abgen-Request': '1' },
    method: 'POST',
    url: '/api/documents',
    payload: { document },
    ...auth(),
  });
  return response;
}

beforeEach(async () => {
  storage = createMemoryStorage();
  app = await buildApp({ config, storage });
  const registered = await initialAccount(app, storage, {
    email: 'a@b.example',
    password: 'Arbeitsblatt-2026',
    displayName: 'A',
  });
  cookie = registered.cookies.find((entry) => entry.name === SESSION_COOKIE)!.value;
});

afterEach(async () => {
  await app.close();
  await storage.close();
});

describe('Dokumente speichern und laden', () => {
  it('legt ein Dokument an und gibt es unverändert zurück', async () => {
    const document = exampleDocument();
    const created = await createRemote(document);
    expect(created.statusCode).toBe(201);
    const { id, revision } = created.json() as { id: string; revision: number };
    expect(revision).toBe(1);

    const loaded = await app.inject({
      headers: { 'X-Abgen-Request': '1' },
      method: 'GET',
      url: `/api/documents/${id}`,
      ...auth(),
    });
    expect(loaded.statusCode).toBe(200);
    const body = loaded.json() as { document: WorksheetDocument };
    expect(body.document).toStrictEqual(document);
  });

  it('lehnt ein ungültiges Dokument mit Pfadangaben ab', async () => {
    const broken = { ...exampleDocument(), meta: { ...exampleDocument().meta, title: '' } };
    const response = await createRemote(broken as WorksheetDocument);
    expect(response.statusCode).toBe(400);
    expect(response.json()).toMatchObject({
      error: 'Dokument ist ungültig',
      problems: [{ path: 'meta.title', message: 'Das Dokument braucht einen Titel' }],
    });
  });

  it('zählt bei jedem Speichern eine Revision hoch', async () => {
    const document = createDocument({ title: 'Erst', seed: 1, now: new Date(0) });
    const { id } = (await createRemote(document)).json() as { id: string };

    for (const title of ['Zweit', 'Dritt']) {
      const response = await app.inject({
        headers: { 'X-Abgen-Request': '1' },
        method: 'PUT',
        url: `/api/documents/${id}`,
        payload: { document: { ...document, meta: { ...document.meta, title } } },
        ...auth(),
      });
      expect(response.statusCode).toBe(200);
    }

    const revisions = await app.inject({
      headers: { 'X-Abgen-Request': '1' },
      method: 'GET',
      url: `/api/documents/${id}/revisions`,
      ...auth(),
    });
    const list = (revisions.json() as { revisions: { revision: number; title: string }[] })
      .revisions;
    expect(list.map((entry) => entry.revision)).toEqual([3, 2, 1]);
    expect(list.map((entry) => entry.title)).toEqual(['Dritt', 'Zweit', 'Erst']);
  });

  it('springt auf eine frühere Revision zurück', async () => {
    const document = createDocument({ title: 'Erst', seed: 1, now: new Date(0) });
    const { id } = (await createRemote(document)).json() as { id: string };
    await app.inject({
      headers: { 'X-Abgen-Request': '1' },
      method: 'PUT',
      url: `/api/documents/${id}`,
      payload: { document: { ...document, meta: { ...document.meta, title: 'Zweit' } } },
      ...auth(),
    });

    const restored = await app.inject({
      headers: { 'X-Abgen-Request': '1' },
      method: 'POST',
      url: `/api/documents/${id}/revisions/1/restore`,
      ...auth(),
    });
    expect(restored.statusCode).toBe(200);
    expect(restored.json()).toMatchObject({ restoredFrom: 1, revision: 3 });

    const loaded = await app.inject({
      headers: { 'X-Abgen-Request': '1' },
      method: 'GET',
      url: `/api/documents/${id}`,
      ...auth(),
    });
    expect((loaded.json() as { document: WorksheetDocument }).document.meta.title).toBe('Erst');
  });

  it('liefert die Dokumentliste mit Vorschaubild', async () => {
    await createRemote(exampleDocument());
    const response = await app.inject({
      headers: { 'X-Abgen-Request': '1' },
      method: 'GET',
      url: '/api/documents',
      ...auth(),
    });
    const documents = (response.json() as { documents: { title: string; preview: string }[] })
      .documents;
    expect(documents).toHaveLength(1);
    expect(documents[0]!.title).toBe('Zahlenmauern bis 20');
    expect(documents[0]!.preview).toContain('<svg');
    expect(documents[0]!.preview).toContain('viewBox="0 0 210 297"');
  });

  it('sucht nach Titel und Tags', async () => {
    await createRemote(createDocument({ title: 'Zahlenmauern', seed: 1, now: new Date(0) }));
    const withTags = createDocument({ title: 'Silben üben', seed: 2, now: new Date(0) });
    withTags.meta.tags = ['Deutsch', 'Silben'];
    await createRemote(withTags);

    const byTitle = await app.inject({
      headers: { 'X-Abgen-Request': '1' },
      method: 'GET',
      url: '/api/documents?q=zahlen',
      ...auth(),
    });
    expect((byTitle.json() as { documents: unknown[] }).documents).toHaveLength(1);

    const byTag = await app.inject({
      headers: { 'X-Abgen-Request': '1' },
      method: 'GET',
      url: '/api/documents?q=deutsch',
      ...auth(),
    });
    const found = (byTag.json() as { documents: { title: string }[] }).documents;
    expect(found.map((entry) => entry.title)).toEqual(['Silben üben']);

    const nothing = await app.inject({
      headers: { 'X-Abgen-Request': '1' },
      method: 'GET',
      url: '/api/documents?q=physik',
      ...auth(),
    });
    expect((nothing.json() as { documents: unknown[] }).documents).toHaveLength(0);
  });

  it('zeigt Dokumente anderer Konten nicht', async () => {
    const { id } = (await createRemote(exampleDocument())).json() as { id: string };
    const other = await app.inject({
      headers: { 'X-Abgen-Request': '1' },
      method: 'GET',
      url: `/api/documents/${id}`,
    });
    expect(other.statusCode).toBe(401);

    const foreign = await app.inject({
      headers: { 'X-Abgen-Request': '1' },
      method: 'GET',
      url: `/api/documents/${id}`,
      cookies: { [SESSION_COOKIE]: 'ungültig' },
    });
    expect(foreign.statusCode).toBe(401);
  });

  it('löscht ein Dokument', async () => {
    const { id } = (await createRemote(exampleDocument())).json() as { id: string };
    const removed = await app.inject({
      headers: { 'X-Abgen-Request': '1' },
      method: 'DELETE',
      url: `/api/documents/${id}`,
      ...auth(),
    });
    expect(removed.statusCode).toBe(200);
    const loaded = await app.inject({
      headers: { 'X-Abgen-Request': '1' },
      method: 'GET',
      url: `/api/documents/${id}`,
      ...auth(),
    });
    expect(loaded.statusCode).toBe(404);
  });
});
