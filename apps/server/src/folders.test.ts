import { initialAccount } from './testing/fixtures.js';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { FastifyInstance } from 'fastify';
import { createDocument, FOLDER_MESSAGES, newId } from '@abgen/model';
import { buildApp } from './app.js';
import { loadConfig } from './config.js';
import { createMemoryStorage, type Storage } from './repositories/index.js';
import { SESSION_COOKIE } from './auth/session.js';
import { hashPassword } from './auth/password.js';

const config = loadConfig({ NODE_ENV: 'test', LOG_LEVEL: 'fatal', STORAGE: 'memory' });
const PASSWORD = 'Arbeitsblatt-2026';

let app: FastifyInstance;
let storage: Storage;
let admin: string;
let anna: string;
let bert: string;

async function teacher(email: string): Promise<string> {
  await storage.users.createUser({
    id: newId(),
    email,
    displayName: email,
    passwordHash: await hashPassword(PASSWORD),
    role: 'teacher',
    active: true,
    mustChangePassword: false,
  });
  const login = await app.inject({
    method: 'POST',
    url: '/api/auth/login',
    headers: { 'X-Abgen-Request': '1' },
    payload: { email, password: PASSWORD },
  });
  return login.cookies.find((entry) => entry.name === SESSION_COOKIE)!.value;
}

function call(
  cookie: string,
  method: 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE',
  url: string,
  payload?: unknown,
) {
  return app.inject({
    method,
    url,
    headers: { 'X-Abgen-Request': '1' },
    cookies: { [SESSION_COOKIE]: cookie },
    ...(payload !== undefined ? { payload: payload as Record<string, unknown> } : {}),
  });
}

async function folder(
  cookie: string,
  name: string,
  parentId: string | null = null,
  base = '/api/folders',
) {
  const response = await call(cookie, 'POST', base, { name, parentId });
  expect(response.statusCode, response.body).toBe(201);
  return (response.json() as { folder: { id: string } }).folder.id;
}

async function sheet(cookie: string, title = 'Blatt') {
  const response = await call(cookie, 'POST', '/api/documents', {
    document: createDocument({ title }),
  });
  return (response.json() as { id: string }).id;
}

beforeEach(async () => {
  storage = createMemoryStorage();
  app = await buildApp({ config, storage });
  const registered = await initialAccount(app, storage, {
    email: 'leitung@schule.example',
    password: PASSWORD,
    displayName: 'Leitung',
  });
  admin = registered.cookies.find((entry) => entry.name === SESSION_COOKIE)!.value;
  anna = await teacher('anna@schule.example');
  bert = await teacher('bert@schule.example');
});

afterEach(async () => {
  await app.close();
  await storage.close();
});

describe('Eigene Ordner', () => {
  it('legt an, benennt um, verschiebt und löscht leere Ordner', async () => {
    const deutsch = await folder(anna, 'Deutsch');
    const lesen = await folder(anna, ' Lesen ', deutsch);
    const list = (await call(anna, 'GET', '/api/folders')).json() as {
      folders: { id: string; name: string; parentId: string | null; documentCount: number }[];
    };
    expect(list.folders).toEqual(
      expect.arrayContaining([
        { id: deutsch, name: 'Deutsch', parentId: null, documentCount: 0 },
        { id: lesen, name: 'Lesen', parentId: deutsch, documentCount: 0 },
      ]),
    );
    expect((await call(bert, 'GET', '/api/folders')).json()).toEqual({ folders: [] });

    const renamed = await call(anna, 'PATCH', `/api/folders/${lesen}`, {
      name: 'Lesen 2',
      parentId: null,
    });
    expect(renamed.json()).toMatchObject({ folder: { name: 'Lesen 2', parentId: null } });

    expect((await call(anna, 'DELETE', `/api/folders/${lesen}`)).statusCode).toBe(200);
    expect((await call(anna, 'GET', '/api/folders')).json()).toMatchObject({
      folders: [{ id: deutsch }],
    });
  });

  it('löscht keinen Ordner mit Blatt oder Unterordner', async () => {
    const deutsch = await folder(anna, 'Deutsch');
    const lesen = await folder(anna, 'Lesen', deutsch);
    const id = await sheet(anna);
    await call(anna, 'PUT', `/api/documents/${id}/folder`, { folderId: lesen });
    for (const target of [deutsch, lesen]) {
      const response = await call(anna, 'DELETE', `/api/folders/${target}`);
      expect(response.statusCode).toBe(409);
      expect(response.json()).toEqual({ error: FOLDER_MESSAGES.notEmpty });
    }
  });

  it('prüft Namen, Doppel und Tiefe – auch beim Verschieben mit Unterordnern', async () => {
    const a = await folder(anna, 'A');
    const b = await folder(anna, 'B', a);
    const c = await folder(anna, 'C', b);
    const tooDeep = await call(anna, 'POST', '/api/folders', { name: 'D', parentId: c });
    expect(tooDeep.statusCode).toBe(400);
    expect(tooDeep.json()).toEqual({ error: FOLDER_MESSAGES.tooDeep });

    const x = await folder(anna, 'X');
    const y = await folder(anna, 'Y', x);
    const moved = await call(anna, 'PATCH', `/api/folders/${b}`, { parentId: y });
    expect(moved.statusCode).toBe(400);
    expect(moved.json()).toEqual({ error: FOLDER_MESSAGES.tooDeep });

    const duplicate = await call(anna, 'POST', '/api/folders', { name: 'a', parentId: null });
    expect(duplicate.json()).toEqual({ error: FOLDER_MESSAGES.duplicate });
    const empty = await call(anna, 'POST', '/api/folders', { name: '  ', parentId: null });
    expect(empty.json()).toEqual({ error: FOLDER_MESSAGES.empty });
  });

  it('nimmt keine fremden Ordner an', async () => {
    const annas = await folder(anna, 'Deutsch');
    const id = await sheet(bert);
    const move = await call(bert, 'PUT', `/api/documents/${id}/folder`, { folderId: annas });
    expect(move.statusCode).toBe(404);
    expect(move.json()).toEqual({ error: FOLDER_MESSAGES.notFound });
    const stored = await storage.documents.getAny(id);
    expect(stored?.folderId ?? null).toBeNull();

    expect((await call(bert, 'PATCH', `/api/folders/${annas}`, { name: 'Meins' })).statusCode).toBe(
      404,
    );
    expect((await call(bert, 'DELETE', `/api/folders/${annas}`)).statusCode).toBe(404);
    const under = await call(bert, 'POST', '/api/folders', { name: 'Unter', parentId: annas });
    expect(under.statusCode).toBe(404);
    const school = await folder(admin, 'Schule', null, '/api/school/folders');
    const intoSchool = await call(bert, 'PUT', `/api/documents/${id}/folder`, { folderId: school });
    expect(intoSchool.statusCode).toBe(404);
  });

  it('zeigt einen Ordner ohne Suche, mit Suche alle Blätter', async () => {
    const deutsch = await folder(anna, 'Deutsch');
    const inside = await sheet(anna, 'Silben');
    const outside = await sheet(anna, 'Silbenrätsel');
    await call(anna, 'PUT', `/api/documents/${inside}/folder`, { folderId: deutsch });
    const ids = async (url: string) =>
      ((await call(anna, 'GET', url)).json() as { documents: { id: string }[] }).documents
        .map((entry) => entry.id)
        .sort();
    expect(await ids(`/api/documents?folder=${deutsch}`)).toEqual([inside]);
    expect(await ids('/api/documents?folder=root')).toEqual([outside]);
    expect(await ids(`/api/documents?folder=${deutsch}&q=Silben`)).toEqual(
      [inside, outside].sort(),
    );
    expect((await call(anna, 'GET', '/api/documents?folder=kaputt')).statusCode).toBe(400);
  });
});

describe('Schulbibliothek mit Ordnern', () => {
  it('lässt nur die Betreuung Schulordner pflegen', async () => {
    const forbidden = await call(anna, 'POST', '/api/school/folders', {
      name: 'X',
      parentId: null,
    });
    expect(forbidden.statusCode).toBe(403);
    const lesen = await folder(admin, 'Lesen', null, '/api/school/folders');
    expect(
      (await call(anna, 'PATCH', `/api/school/folders/${lesen}`, { name: 'Y' })).statusCode,
    ).toBe(403);
    expect((await call(anna, 'DELETE', `/api/school/folders/${lesen}`)).statusCode).toBe(403);
    const list = (await call(anna, 'GET', '/api/school/folders')).json();
    expect(list).toEqual({
      folders: [{ id: lesen, name: 'Lesen', parentId: null, documentCount: 0 }],
      unsortedCount: 0,
    });
    const personal = await folder(anna, 'Privat');
    expect(
      (await call(admin, 'PATCH', `/api/school/folders/${personal}`, { name: 'Z' })).statusCode,
    ).toBe(404);
  });

  it('verlangt einen Schulordner, sobald es welche gibt', async () => {
    const id = await sheet(anna);
    const withoutFolders = await call(anna, 'PUT', `/api/documents/${id}/school`, { shared: true });
    expect(withoutFolders.json()).toEqual({ shared: true, folderId: null });
    expect((await call(anna, 'GET', '/api/school/folders')).json()).toMatchObject({
      unsortedCount: 1,
    });

    const lesen = await folder(admin, 'Lesen', null, '/api/school/folders');
    const second = await sheet(anna, 'Zweites');
    const missing = await call(anna, 'PUT', `/api/documents/${second}/school`, {
      shared: true,
      folderId: null,
    });
    expect(missing.statusCode).toBe(400);
    expect(missing.json()).toEqual({ error: FOLDER_MESSAGES.chooseSchoolFolder });

    const personal = await folder(anna, 'Privat');
    const wrong = await call(anna, 'PUT', `/api/documents/${second}/school`, {
      shared: true,
      folderId: personal,
    });
    expect(wrong.statusCode).toBe(404);

    const ok = await call(anna, 'PUT', `/api/documents/${second}/school`, {
      shared: true,
      folderId: lesen,
    });
    expect(ok.json()).toEqual({ shared: true, folderId: lesen });
    const library = (await call(bert, 'GET', `/api/documents/school?folder=${lesen}`)).json() as {
      documents: { id: string }[];
    };
    expect(library.documents.map((entry) => entry.id)).toEqual([second]);
    const unsorted = (await call(bert, 'GET', '/api/documents/school?folder=unsorted')).json() as {
      documents: { id: string }[];
    };
    expect(unsorted.documents.map((entry) => entry.id)).toEqual([id]);
  });

  it('lässt die Betreuung umsortieren und herausnehmen, ohne das Blatt zu ändern', async () => {
    const lesen = await folder(admin, 'Lesen', null, '/api/school/folders');
    const mathe = await folder(admin, 'Mathe', null, '/api/school/folders');
    const id = await sheet(anna);
    await call(anna, 'PUT', `/api/documents/${id}/school`, { shared: true, folderId: lesen });

    const resorted = await call(admin, 'PUT', `/api/documents/${id}/school`, {
      shared: true,
      folderId: mathe,
    });
    expect(resorted.json()).toEqual({ shared: true, folderId: mathe });
    const removed = await call(admin, 'PUT', `/api/documents/${id}/school`, { shared: false });
    expect(removed.statusCode).toBe(200);
    const stored = await storage.documents.getAny(id);
    expect(stored).toMatchObject({
      sharedWithSchool: false,
      revision: 1,
      ownerId: expect.any(String),
    });

    // Ein nie freigegebenes fremdes Blatt kann auch die Betreuung nicht freigeben.
    const other = await sheet(anna, 'Privat');
    const share = await call(admin, 'PUT', `/api/documents/${other}/school`, {
      shared: true,
      folderId: lesen,
    });
    expect(share.statusCode).toBe(404);
  });

  it('lässt eine Lehrkraft fremde Blätter nicht herausnehmen', async () => {
    const id = await sheet(anna);
    await call(anna, 'PUT', `/api/documents/${id}/school`, { shared: true });
    const response = await call(bert, 'PUT', `/api/documents/${id}/school`, { shared: false });
    expect(response.statusCode).toBe(404);
    expect((await storage.documents.getAny(id))?.sharedWithSchool).toBe(true);
  });

  it('löscht keinen Schulordner mit freigegebenem Blatt', async () => {
    const lesen = await folder(admin, 'Lesen', null, '/api/school/folders');
    const id = await sheet(anna);
    await call(anna, 'PUT', `/api/documents/${id}/school`, { shared: true, folderId: lesen });
    const response = await call(admin, 'DELETE', `/api/school/folders/${lesen}`);
    expect(response.statusCode).toBe(409);
  });
});
