import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { FastifyInstance } from 'fastify';
import { buildApp } from './app.js';
import { loadConfig } from './config.js';
import { createMemoryStorage, type Storage } from './repositories/index.js';
import { checkPassword, hashPassword, verifyPassword } from './auth/password.js';
import { SESSION_COOKIE } from './auth/session.js';
import { initialAccount } from './testing/fixtures.js';

const config = loadConfig({ NODE_ENV: 'test', LOG_LEVEL: 'fatal', STORAGE: 'memory' });
let app: FastifyInstance;
let storage: Storage;
const credentials = { email: 'a@b.example', password: 'Arbeitsblatt-2026', displayName: 'A' };
const register = (payload: Record<string, string>) =>
  app.inject({
    method: 'POST',
    url: '/api/auth/register',
    headers: { 'X-Abgen-Request': '1' },
    payload,
  });
const login = (payload: Record<string, string>) =>
  app.inject({
    method: 'POST',
    url: '/api/auth/login',
    headers: { 'X-Abgen-Request': '1' },
    payload,
  });
const sessionCookie = (response: Awaited<ReturnType<typeof register>>) =>
  response.cookies.find((cookie) => cookie.name === SESSION_COOKIE)?.value ?? '';

beforeEach(async () => {
  storage = createMemoryStorage();
  app = await buildApp({ config, storage });
});
afterEach(async () => {
  await app.close();
});

describe('Passwörter', () => {
  it('werden mit Argon2id gehasht und geprüft', async () => {
    const stored = await hashPassword('Arbeitsblatt-2026');
    expect(stored.startsWith('$argon2id$')).toBe(true);
    expect(await verifyPassword(stored, 'Arbeitsblatt-2026')).toBe(true);
    expect(await verifyPassword(stored, 'falsch')).toBe(false);
  });
  it('brauchen mindestens zehn Zeichen', () => {
    expect(checkPassword('kurz')).toMatch(/mindestens 10 Zeichen/);
    expect(checkPassword('lang-genug-2026')).toBeNull();
  });
});
describe('Anmeldung', () => {
  it('hält die erste öffentliche Registrierung geschlossen', async () => {
    const state = await app.inject({ method: 'GET', url: '/api/auth/state' });
    expect(state.json()).toMatchObject({ needsFirstAccount: false, localSetupRequired: true });
    expect((await register(credentials)).statusCode).toBe(403);
    expect(await storage.users.countUsers()).toBe(0);
  });
  it('öffnet den ersten Admin auch bei erlaubter Folgeregistrierung nicht', async () => {
    await app.close();
    app = await buildApp({ config: { ...config, ALLOW_REGISTRATION: true }, storage });
    expect((await register(credentials)).statusCode).toBe(403);
    expect(await storage.users.countUsers()).toBe(0);
  });
  it('meldet einen ausdrücklich lokal eingerichteten Admin mit HttpOnly-Cookie an', async () => {
    const response = await initialAccount(app, storage, credentials);
    expect(response.statusCode).toBe(200);
    expect(response.json()).toMatchObject({ user: { role: 'admin', email: credentials.email } });
    const cookie = response.cookies.find((entry) => entry.name === SESSION_COOKIE);
    expect(cookie?.httpOnly).toBe(true);
    expect(cookie?.sameSite?.toLowerCase()).toBe('lax');
  });
  it('lehnt weitere Konten bei geschlossener Registrierung ab', async () => {
    await initialAccount(app, storage, credentials);
    const response = await register({ ...credentials, email: 'c@d.example' });
    expect(response.statusCode).toBe(403);
  });
  it('erlaubt ausdrücklich geöffnete Folgeregistrierung ausschließlich als Lehrkraft', async () => {
    await initialAccount(app, storage, credentials);
    await app.close();
    app = await buildApp({ config: { ...config, ALLOW_REGISTRATION: true }, storage });
    const response = await register({ ...credentials, email: 'c@d.example' });
    expect(response.statusCode).toBe(201);
    expect(response.json()).toMatchObject({ user: { role: 'teacher' } });
    expect((await register({ ...credentials, password: 'kurz' })).statusCode).toBe(400);
    expect((await register({ ...credentials, email: 'A@B.example' })).statusCode).toBe(409);
  });
  it('meldet an und ab und widerruft ein kopiertes Cookie', async () => {
    await initialAccount(app, storage, credentials);
    const cookie = sessionCookie(await login(credentials));
    expect(
      (
        await app.inject({
          method: 'GET',
          url: '/api/auth/me',
          cookies: { [SESSION_COOKIE]: cookie },
        })
      ).statusCode,
    ).toBe(200);
    await app.inject({
      method: 'POST',
      url: '/api/auth/logout',
      headers: { 'X-Abgen-Request': '1' },
      cookies: { [SESSION_COOKIE]: cookie },
    });
    expect(
      (
        await app.inject({
          method: 'GET',
          url: '/api/auth/me',
          cookies: { [SESSION_COOKIE]: cookie },
        })
      ).statusCode,
    ).toBe(401);
  });
  it('weist falsche Zugangsdaten mit derselben Meldung ab', async () => {
    await initialAccount(app, storage, credentials);
    const wrong = await login({ ...credentials, password: 'Arbeitsblatt-2027' });
    const unknown = await login({ ...credentials, email: 'x@b.example' });
    expect(wrong.statusCode).toBe(401);
    expect(unknown.statusCode).toBe(401);
    expect(wrong.json()).toEqual(unknown.json());
  });
  it('lehnt mutations ohne Request-Header und mit fremder Origin ab', async () => {
    expect(
      (await app.inject({ method: 'POST', url: '/api/auth/login', payload: credentials }))
        .statusCode,
    ).toBe(403);
    expect(
      (
        await app.inject({
          method: 'POST',
          url: '/api/auth/login',
          headers: { 'X-Abgen-Request': '1', Origin: 'https://foreign.invalid' },
          payload: credentials,
        })
      ).statusCode,
    ).toBe(403);
  });
  it('lässt ohne Anmeldung nicht an Dokumente', async () => {
    expect((await app.inject({ method: 'GET', url: '/api/documents' })).statusCode).toBe(401);
  });
});
