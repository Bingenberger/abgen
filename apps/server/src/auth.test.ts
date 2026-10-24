import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { FastifyInstance } from 'fastify';
import { buildApp } from './app.js';
import { loadConfig } from './config.js';
import { createMemoryStorage, type Storage } from './repositories/index.js';
import { checkPassword, hashPassword, verifyPassword } from './auth/password.js';
import { SESSION_COOKIE } from './auth/session.js';

const config = loadConfig({ NODE_ENV: 'test', LOG_LEVEL: 'fatal', STORAGE: 'memory' });

let app: FastifyInstance;
let storage: Storage;

const register = (payload: Record<string, string>) =>
  app.inject({ method: 'POST', url: '/api/auth/register', payload });

const login = (payload: Record<string, string>) =>
  app.inject({ method: 'POST', url: '/api/auth/login', payload });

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
  it('legt das erste Konto an und setzt ein httpOnly-Cookie', async () => {
    const state = await app.inject({ method: 'GET', url: '/api/auth/state' });
    expect(state.json()).toMatchObject({ needsFirstAccount: true });

    const response = await register({
      email: 'Lehrkraft@Schule.example',
      password: 'Arbeitsblatt-2026',
      displayName: 'Frau Berger',
    });
    expect(response.statusCode).toBe(201);
    expect(response.json()).toMatchObject({
      user: { email: 'lehrkraft@schule.example', displayName: 'Frau Berger' },
    });
    const cookie = response.cookies.find((entry) => entry.name === SESSION_COOKIE);
    expect(cookie?.httpOnly).toBe(true);
    expect(cookie?.sameSite?.toLowerCase()).toBe('lax');
  });

  it('lehnt ein zweites Konto ab, solange die Registrierung geschlossen ist', async () => {
    await register({ email: 'a@b.example', password: 'Arbeitsblatt-2026', displayName: 'A' });
    const second = await register({
      email: 'c@d.example',
      password: 'Arbeitsblatt-2026',
      displayName: 'C',
    });
    expect(second.statusCode).toBe(403);
    expect(second.json()).toMatchObject({ message: 'Neue Konten legt die Schulverwaltung an.' });
  });

  it('erlaubt weitere Konten, wenn die Registrierung offen ist', async () => {
    await app.close();
    app = await buildApp({
      config: loadConfig({ LOG_LEVEL: 'fatal', STORAGE: 'memory', ALLOW_REGISTRATION: 'true' }),
      storage,
    });
    await register({ email: 'a@b.example', password: 'Arbeitsblatt-2026', displayName: 'A' });
    const second = await register({
      email: 'c@d.example',
      password: 'Arbeitsblatt-2026',
      displayName: 'C',
    });
    expect(second.statusCode).toBe(201);
  });

  it('weist kurze Passwörter und doppelte Adressen ab', async () => {
    const short = await register({ email: 'a@b.example', password: 'kurz', displayName: 'A' });
    expect(short.statusCode).toBe(400);

    await register({ email: 'a@b.example', password: 'Arbeitsblatt-2026', displayName: 'A' });
    await app.close();
    app = await buildApp({
      config: loadConfig({ LOG_LEVEL: 'fatal', STORAGE: 'memory', ALLOW_REGISTRATION: 'true' }),
      storage,
    });
    const duplicate = await register({
      email: 'A@B.example',
      password: 'Arbeitsblatt-2026',
      displayName: 'A',
    });
    expect(duplicate.statusCode).toBe(409);
  });

  it('meldet an und ab', async () => {
    await register({ email: 'a@b.example', password: 'Arbeitsblatt-2026', displayName: 'A' });
    const response = await login({ email: 'a@b.example', password: 'Arbeitsblatt-2026' });
    expect(response.statusCode).toBe(200);
    const cookie = sessionCookie(response);

    const me = await app.inject({
      method: 'GET',
      url: '/api/auth/me',
      cookies: { [SESSION_COOKIE]: cookie },
    });
    expect(me.json()).toMatchObject({ user: { email: 'a@b.example' } });

    await app.inject({
      method: 'POST',
      url: '/api/auth/logout',
      cookies: { [SESSION_COOKIE]: cookie },
    });
    const after = await app.inject({
      method: 'GET',
      url: '/api/auth/me',
      cookies: { [SESSION_COOKIE]: cookie },
    });
    expect(after.statusCode).toBe(401);
  });

  it('weist falsche Zugangsdaten mit derselben Meldung ab', async () => {
    await register({ email: 'a@b.example', password: 'Arbeitsblatt-2026', displayName: 'A' });
    const wrongPassword = await login({ email: 'a@b.example', password: 'Arbeitsblatt-2027' });
    const unknownUser = await login({ email: 'x@b.example', password: 'Arbeitsblatt-2026' });
    expect(wrongPassword.statusCode).toBe(401);
    expect(unknownUser.statusCode).toBe(401);
    expect(wrongPassword.json()).toEqual(unknownUser.json());
  });

  it('lässt ohne Anmeldung nicht an Dokumente', async () => {
    const response = await app.inject({ method: 'GET', url: '/api/documents' });
    expect(response.statusCode).toBe(401);
    expect(response.json()).toMatchObject({ error: 'Nicht angemeldet' });
  });
});
