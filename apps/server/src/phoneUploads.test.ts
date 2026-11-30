import { initialAccount } from './testing/fixtures.js';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { FastifyInstance } from 'fastify';
import { buildApp } from './app.js';
import { loadConfig } from './config.js';
import { createMemoryStorage, type Storage } from './repositories/index.js';
import { SESSION_COOKIE } from './auth/session.js';
import { PhoneUploadStore, PHONE_UPLOAD_TTL_MS } from './phoneUploads/store.js';

const JPEG = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3, 0xff, 0xd9]);

let app: FastifyInstance;
let storage: Storage;
let cookie: string;

const signedIn = (session = cookie) => ({ cookies: { [SESSION_COOKIE]: session } });

/** Bild wie vom Handy: Multipart ohne Anmeldung. */
function phoneImage(data: Buffer, type = 'image/jpeg') {
  const boundary = '----abgen-handy';
  return {
    headers: {
      'X-Abgen-Request': '1',
      'content-type': `multipart/form-data; boundary=${boundary}`,
    },
    payload: Buffer.concat([
      Buffer.from(
        `--${boundary}\r\nContent-Disposition: form-data; name="file"; filename="foto"\r\n` +
          `Content-Type: ${type}\r\n\r\n`,
      ),
      data,
      Buffer.from(`\r\n--${boundary}--\r\n`),
    ]),
  };
}

async function newToken(session = cookie): Promise<string> {
  const response = await app.inject({
    headers: { 'X-Abgen-Request': '1' },
    method: 'POST',
    url: '/api/phone-uploads',
    ...signedIn(session),
  });
  expect(response.statusCode, response.body).toBe(201);
  return (response.json() as { token: string }).token;
}

beforeEach(async () => {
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
  await app.close();
  await storage.close();
});

describe('Bilder vom Smartphone', () => {
  it('nimmt ein Bild vom Handy an und gibt es nur der Lehrkraft heraus', async () => {
    const token = await newToken();
    expect(token).toMatch(/^[\w-]{32}$/);

    const sent = await app.inject({
      method: 'POST',
      url: `/api/phone-uploads/${token}`,
      ...phoneImage(JPEG),
    });
    expect(sent.statusCode, sent.body).toBe(201);
    expect(sent.json()).toEqual({ count: 1 });

    const list = await app.inject({
      method: 'GET',
      url: `/api/phone-uploads/${token}`,
      ...signedIn(),
    });
    expect(list.statusCode).toBe(200);
    expect((list.json() as { images: unknown[] }).images).toEqual([
      { index: 0, mime: 'image/jpeg', size: JPEG.length },
    ]);

    const image = await app.inject({
      method: 'GET',
      url: `/api/phone-uploads/${token}/0`,
      ...signedIn(),
    });
    expect(image.statusCode).toBe(200);
    expect(image.headers['content-type']).toBe('image/jpeg');
    expect(image.headers['x-content-type-options']).toBe('nosniff');
    expect(image.rawPayload).toEqual(JPEG);

    // Ohne Anmeldung gibt es nichts heraus.
    const anonymous = await app.inject({ method: 'GET', url: `/api/phone-uploads/${token}` });
    expect(anonymous.statusCode).toBe(401);
  });

  it('legt ohne Anmeldung kein Token an', async () => {
    const response = await app.inject({
      headers: { 'X-Abgen-Request': '1' },
      method: 'POST',
      url: '/api/phone-uploads',
    });
    expect(response.statusCode).toBe(401);
  });

  it('kennt fremde oder erfundene Tokens nicht', async () => {
    const token = await newToken();
    const created = await app.inject({
      headers: { 'X-Abgen-Request': '1' },
      method: 'POST',
      url: '/api/users',
      payload: { email: 'c@d.example', displayName: 'C' },
      ...signedIn(),
    });
    const { password } = created.json() as { password: string };
    const login = await app.inject({
      headers: { 'X-Abgen-Request': '1' },
      method: 'POST',
      url: '/api/auth/login',
      payload: { email: 'c@d.example', password },
    });
    const other = login.cookies.find((entry) => entry.name === SESSION_COOKIE)!.value;
    const foreign = await app.inject({
      method: 'GET',
      url: `/api/phone-uploads/${token}`,
      ...signedIn(other),
    });
    expect(foreign.statusCode).toBe(404);

    const invented = await app.inject({
      method: 'POST',
      url: `/api/phone-uploads/${'x'.repeat(32)}`,
      ...phoneImage(JPEG),
    });
    expect(invented.statusCode).toBe(404);
  });

  it('nimmt große Fotos bis 10 MB an, größere nicht', async () => {
    const token = await newToken();
    const photo = Buffer.concat([JPEG, Buffer.alloc(3 * 1024 * 1024)]);
    const ok = await app.inject({
      method: 'POST',
      url: `/api/phone-uploads/${token}`,
      ...phoneImage(photo),
    });
    expect(ok.statusCode, ok.body).toBe(201);
    const huge = Buffer.alloc(11 * 1024 * 1024);
    const tooBig = await app.inject({
      method: 'POST',
      url: `/api/phone-uploads/${token}`,
      ...phoneImage(huge),
    });
    expect(tooBig.statusCode).toBe(413);
  });

  it('nimmt nur Fotos an (kein SVG)', async () => {
    const token = await newToken();
    const response = await app.inject({
      method: 'POST',
      url: `/api/phone-uploads/${token}`,
      ...phoneImage(Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"/>'), 'image/svg+xml'),
    });
    expect(response.statusCode).toBe(415);
  });

  it('nimmt höchstens 20 Bilder je Link an', async () => {
    const token = await newToken();
    for (let index = 0; index < 20; index++) {
      const response = await app.inject({
        method: 'POST',
        url: `/api/phone-uploads/${token}`,
        ...phoneImage(JPEG),
      });
      expect(response.statusCode).toBe(201);
    }
    const tooMany = await app.inject({
      method: 'POST',
      url: `/api/phone-uploads/${token}`,
      ...phoneImage(JPEG),
    });
    expect(tooMany.statusCode).toBe(429);
  });
});

describe('Speicher für Bilder vom Smartphone', () => {
  it('vergisst Links und Bilder nach 15 Minuten', () => {
    const store = new PhoneUploadStore();
    const { token } = store.create('u1', 0);
    expect(store.add(token, { data: JPEG, mime: 'image/jpeg' }, 1000)).toBe(1);
    expect(store.list(token, 'u1', PHONE_UPLOAD_TTL_MS - 1)?.images).toHaveLength(1);
    expect(store.list(token, 'u1', PHONE_UPLOAD_TTL_MS + 1)).toBeNull();
    expect(store.add(token, { data: JPEG, mime: 'image/jpeg' }, PHONE_UPLOAD_TTL_MS + 1)).toBe(
      'unknown',
    );
    expect(PHONE_UPLOAD_TTL_MS).toBe(15 * 60 * 1000);
  });

  it('hält je Person höchstens drei Links offen, ohne fremde zu verdrängen', () => {
    const store = new PhoneUploadStore();
    const other = store.create('u2', 0).token;
    const own = [1, 2, 3, 4].map((at) => store.create('u1', at).token);
    expect(store.exists(own[0]!, 10)).toBeNull();
    expect(own.slice(1).every((token) => store.exists(token, 10))).toBe(true);
    expect(store.exists(other, 10)).not.toBeNull();
  });

  it('nimmt keine Bilder mehr an, wenn der Speicher voll ist', () => {
    const store = new PhoneUploadStore({ maxBytes: 10 });
    const { token } = store.create('u1', 0);
    expect(store.add(token, { data: Buffer.alloc(8), mime: 'image/jpeg' }, 1)).toBe(1);
    expect(store.add(token, { data: Buffer.alloc(8), mime: 'image/jpeg' }, 2)).toBe('busy');
  });
});
