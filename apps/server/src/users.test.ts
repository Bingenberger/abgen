import { initialAccount } from './testing/fixtures.js';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { FastifyInstance } from 'fastify';
import { buildApp } from './app.js';
import { loadConfig } from './config.js';
import { createMemoryStorage, type Storage } from './repositories/index.js';
import { SESSION_COOKIE } from './auth/session.js';
import { oneTimePassword } from './routes/users.js';

const config = loadConfig({ NODE_ENV: 'test', LOG_LEVEL: 'fatal', STORAGE: 'memory' });

let app: FastifyInstance;
let storage: Storage;
let adminCookie: string;

const auth = (cookie = adminCookie) => ({ cookies: { [SESSION_COOKIE]: cookie } });

beforeEach(async () => {
  storage = createMemoryStorage();
  app = await buildApp({ config, storage });
  const registered = await initialAccount(app, storage, {
    email: 'leitung@schule.example',
    password: 'Arbeitsblatt-2026',
    displayName: 'Leitung',
  });
  adminCookie = registered.cookies.find((entry) => entry.name === SESSION_COOKIE)!.value;
});

afterEach(async () => {
  await app.close();
  await storage.close();
});

describe('Kontoverwaltung (V5)', () => {
  it('macht das erste Konto zur Betreuung', async () => {
    const me = await app.inject({
      headers: { 'X-Abgen-Request': '1' },
      method: 'GET',
      url: '/api/auth/me',
      ...auth(),
    });
    expect(me.json()).toMatchObject({ user: { role: 'admin', displayName: 'Leitung' } });
  });

  it('legt Konten mit Einmal-Passwort an', async () => {
    const response = await app.inject({
      headers: { 'X-Abgen-Request': '1' },
      method: 'POST',
      url: '/api/users',
      payload: { email: 'berger@schule.example', displayName: 'Frau Berger' },
      ...auth(),
    });
    expect(response.statusCode).toBe(201);
    const body = response.json() as {
      user: { role: string; mustChangePassword: boolean };
      password: string;
    };
    expect(body.user).toMatchObject({ role: 'teacher', mustChangePassword: true });
    expect(body.password.length).toBeGreaterThan(9);

    // Mit dem Einmal-Passwort anmelden und es ändern.
    const login = await app.inject({
      headers: { 'X-Abgen-Request': '1' },
      method: 'POST',
      url: '/api/auth/login',
      payload: { email: 'berger@schule.example', password: body.password },
    });
    expect(login.statusCode).toBe(200);
    expect(login.json()).toMatchObject({ user: { mustChangePassword: true } });
    const cookie = login.cookies.find((entry) => entry.name === SESSION_COOKIE)!.value;

    const changed = await app.inject({
      headers: { 'X-Abgen-Request': '1' },
      method: 'POST',
      url: '/api/auth/password',
      payload: { current: body.password, next: 'Silben-ueben-2026' },
      ...auth(cookie),
    });
    expect(changed.statusCode).toBe(200);
    const rotated = changed.cookies.find((entry) => entry.name === SESSION_COOKIE)!.value;
    expect(rotated).not.toBe(cookie);
    expect(
      (await app.inject({ method: 'GET', url: '/api/auth/me', ...auth(cookie) })).statusCode,
    ).toBe(401);
    const me = await app.inject({
      headers: { 'X-Abgen-Request': '1' },
      method: 'GET',
      url: '/api/auth/me',
      ...auth(rotated),
    });
    expect(me.json()).toMatchObject({ user: { mustChangePassword: false } });
  });

  it('setzt Passwörter zurück und beendet die Sitzungen', async () => {
    const created = (
      await app.inject({
        headers: { 'X-Abgen-Request': '1' },
        method: 'POST',
        url: '/api/users',
        payload: { email: 'berger@schule.example', displayName: 'Frau Berger' },
        ...auth(),
      })
    ).json() as { user: { id: string }; password: string };

    const login = await app.inject({
      headers: { 'X-Abgen-Request': '1' },
      method: 'POST',
      url: '/api/auth/login',
      payload: { email: 'berger@schule.example', password: created.password },
    });
    const cookie = login.cookies.find((entry) => entry.name === SESSION_COOKIE)!.value;

    const reset = await app.inject({
      headers: { 'X-Abgen-Request': '1' },
      method: 'POST',
      url: `/api/users/${created.user.id}/password`,
      ...auth(),
    });
    expect(reset.statusCode).toBe(200);
    const next = (reset.json() as { password: string }).password;
    expect(next).not.toBe(created.password);

    // Die alte Sitzung gilt nicht mehr.
    const me = await app.inject({
      headers: { 'X-Abgen-Request': '1' },
      method: 'GET',
      url: '/api/auth/me',
      ...auth(cookie),
    });
    expect(me.statusCode).toBe(401);

    const again = await app.inject({
      headers: { 'X-Abgen-Request': '1' },
      method: 'POST',
      url: '/api/auth/login',
      payload: { email: 'berger@schule.example', password: next },
    });
    expect(again.statusCode).toBe(200);
  });

  it('sperrt Konten und lässt sie nicht mehr anmelden', async () => {
    const created = (
      await app.inject({
        headers: { 'X-Abgen-Request': '1' },
        method: 'POST',
        url: '/api/users',
        payload: { email: 'berger@schule.example', displayName: 'Frau Berger' },
        ...auth(),
      })
    ).json() as { user: { id: string }; password: string };

    await app.inject({
      headers: { 'X-Abgen-Request': '1' },
      method: 'PATCH',
      url: `/api/users/${created.user.id}`,
      payload: { active: false },
      ...auth(),
    });

    const login = await app.inject({
      headers: { 'X-Abgen-Request': '1' },
      method: 'POST',
      url: '/api/auth/login',
      payload: { email: 'berger@schule.example', password: created.password },
    });
    expect(login.statusCode).toBe(403);
    expect(login.json()).toMatchObject({ error: 'Konto gesperrt' });
  });

  it('lässt Lehrkräfte nicht an die Kontoverwaltung', async () => {
    const created = (
      await app.inject({
        headers: { 'X-Abgen-Request': '1' },
        method: 'POST',
        url: '/api/users',
        payload: { email: 'berger@schule.example', displayName: 'Frau Berger' },
        ...auth(),
      })
    ).json() as { password: string };
    const login = await app.inject({
      headers: { 'X-Abgen-Request': '1' },
      method: 'POST',
      url: '/api/auth/login',
      payload: { email: 'berger@schule.example', password: created.password },
    });
    const cookie = login.cookies.find((entry) => entry.name === SESSION_COOKIE)!.value;

    const list = await app.inject({
      headers: { 'X-Abgen-Request': '1' },
      method: 'GET',
      url: '/api/users',
      ...auth(cookie),
    });
    expect(list.statusCode).toBe(403);
    expect(list.json()).toMatchObject({
      message: 'Konten verwaltet die Person, die die Instanz betreut.',
    });
  });

  it('verhindert, dass die Betreuung sich selbst entrechtet', async () => {
    const me = (
      await app.inject({
        headers: { 'X-Abgen-Request': '1' },
        method: 'GET',
        url: '/api/auth/me',
        ...auth(),
      })
    ).json() as {
      user: { id: string };
    };
    const response = await app.inject({
      headers: { 'X-Abgen-Request': '1' },
      method: 'PATCH',
      url: `/api/users/${me.user.id}`,
      payload: { role: 'teacher' },
      ...auth(),
    });
    expect(response.statusCode).toBe(400);
  });

  it('erzeugt lesbare Einmal-Passwörter', () => {
    const password = oneTimePassword();
    expect(password).toMatch(/^[A-ZÄÖÜ][a-zäöü]+-[A-ZÄÖÜ][a-zäöü]+-\d{4}$/);
    expect(oneTimePassword()).not.toBe(password);
  });
});
