import { newId } from '@abgen/model';
import type { FastifyPluginAsync, FastifyRequest } from 'fastify';
import { z } from 'zod';
import type { Config } from '../config.js';
import {
  createSessionToken,
  hashToken,
  SESSION_COOKIE,
  sessionCookieOptions,
  sessionExpiry,
} from '../auth/session.js';
import { checkPassword, hashPassword, verifyPassword } from '../auth/password.js';
import type { Storage, UserRecord } from '../repositories/index.js';

const credentialsSchema = z.object({
  email: z
    .string()
    .trim()
    .toLowerCase()
    .pipe(z.email({ error: 'Bitte eine E-Mail-Adresse angeben.' })),
  password: z.string().min(1, { error: 'Bitte ein Passwort angeben.' }),
});

const registerSchema = credentialsSchema.extend({
  displayName: z.string().trim().min(1, { error: 'Bitte einen Namen angeben.' }),
});

export interface AuthOptions {
  storage: Storage;
  config: Config;
}

/** Angemeldetes Konto zur Anfrage ermitteln (Sitzungscookie). */
export async function currentUser(
  request: FastifyRequest,
  storage: Storage,
): Promise<UserRecord | null> {
  const token = request.cookies[SESSION_COOKIE];
  if (!token) return null;
  const session = await storage.users.findSession(hashToken(token));
  if (!session) return null;
  if (session.expiresAt.getTime() <= Date.now()) {
    await storage.users.deleteSession(session.tokenHash);
    return null;
  }
  return storage.users.findUserById(session.userId);
}

export const publicUser = (user: UserRecord) => ({
  id: user.id,
  email: user.email,
  displayName: user.displayName,
  role: user.role,
  mustChangePassword: user.mustChangePassword,
  active: user.active,
});

/**
 * Anmeldung mit E-Mail und Passwort (Vorgabe V1/V2: eine Instanz pro Schule,
 * kein LDAP/OIDC). Die Sitzung liegt in einem `httpOnly`-Cookie.
 */
export const authRoutes =
  ({ storage, config }: AuthOptions): FastifyPluginAsync =>
  async (app) => {
    const cookieOptions = sessionCookieOptions(config.COOKIE_SECURE);

    const startSession = async (userId: string): Promise<string> => {
      const { token, hash } = createSessionToken();
      const now = new Date();
      await storage.users.createSession({
        tokenHash: hash,
        userId,
        createdAt: now,
        expiresAt: sessionExpiry(now),
      });
      return token;
    };

    app.get('/api/auth/me', async (request, reply) => {
      const user = await currentUser(request, storage);
      if (!user) {
        return reply.status(401).send({ error: 'Nicht angemeldet' });
      }
      return { user: publicUser(user) };
    });

    app.post('/api/auth/register', async (request, reply) => {
      const parsed = registerSchema.safeParse(request.body);
      if (!parsed.success) {
        return reply.status(400).send({
          error: 'Angaben unvollständig',
          issues: parsed.error.issues.map((issue) => ({
            path: issue.path.join('.'),
            message: issue.message,
          })),
        });
      }
      const count = await storage.users.countUsers();
      // Das erste Konto darf immer angelegt werden; danach nur, wenn erlaubt.
      if (count > 0 && !config.ALLOW_REGISTRATION) {
        return reply.status(403).send({
          error: 'Registrierung geschlossen',
          message: 'Neue Konten legt die Schulverwaltung an.',
        });
      }
      const passwordProblem = checkPassword(parsed.data.password);
      if (passwordProblem) {
        return reply.status(400).send({ error: 'Passwort zu kurz', message: passwordProblem });
      }
      if (await storage.users.findUserByEmail(parsed.data.email)) {
        return reply.status(409).send({
          error: 'E-Mail bereits vergeben',
          message: 'Für diese E-Mail-Adresse gibt es schon ein Konto.',
        });
      }
      const user = await storage.users.createUser({
        id: newId(),
        email: parsed.data.email,
        displayName: parsed.data.displayName,
        passwordHash: await hashPassword(parsed.data.password),
        // Das erste Konto betreut die Instanz (Vorgabe V5).
        role: count === 0 ? 'admin' : 'teacher',
        mustChangePassword: false,
        active: true,
      });
      const token = await startSession(user.id);
      return reply
        .setCookie(SESSION_COOKIE, token, cookieOptions)
        .status(201)
        .send({
          user: publicUser(user),
        });
    });

    app.post('/api/auth/login', async (request, reply) => {
      const parsed = credentialsSchema.safeParse(request.body);
      if (!parsed.success) {
        return reply.status(400).send({ error: 'Angaben unvollständig' });
      }
      const user = await storage.users.findUserByEmail(parsed.data.email);
      const valid = user ? await verifyPassword(user.passwordHash, parsed.data.password) : false;
      if (user && valid && !user.active) {
        return reply.status(403).send({
          error: 'Konto gesperrt',
          message: 'Dieses Konto ist deaktiviert. Bitte an die Betreuung der Instanz wenden.',
        });
      }
      if (!user || !valid) {
        return reply.status(401).send({
          error: 'Anmeldung fehlgeschlagen',
          message: 'E-Mail-Adresse oder Passwort stimmt nicht.',
        });
      }
      const token = await startSession(user.id);
      return reply.setCookie(SESSION_COOKIE, token, cookieOptions).send({ user: publicUser(user) });
    });

    app.post('/api/auth/logout', async (request, reply) => {
      const token = request.cookies[SESSION_COOKIE];
      if (token) await storage.users.deleteSession(hashToken(token));
      return reply.clearCookie(SESSION_COOKIE, { path: '/' }).send({ ok: true });
    });

    /** Eigenes Passwort ändern (auch nach dem Zurücksetzen). */
    app.post('/api/auth/password', async (request, reply) => {
      const user = await currentUser(request, storage);
      if (!user) return reply.status(401).send({ error: 'Nicht angemeldet' });
      const parsed = z
        .object({ current: z.string().min(1), next: z.string().min(1) })
        .safeParse(request.body);
      if (!parsed.success) return reply.status(400).send({ error: 'Angaben unvollständig' });
      if (!(await verifyPassword(user.passwordHash, parsed.data.current))) {
        return reply.status(401).send({
          error: 'Passwort falsch',
          message: 'Das bisherige Passwort stimmt nicht.',
        });
      }
      const problem = checkPassword(parsed.data.next);
      if (problem) return reply.status(400).send({ error: 'Passwort zu kurz', message: problem });
      await storage.users.setPassword(user.id, await hashPassword(parsed.data.next), false);
      return { ok: true };
    });

    app.get('/api/auth/state', async () => ({
      /** Zeigt der Oberfläche, ob ein erstes Konto angelegt werden muss. */
      needsFirstAccount: (await storage.users.countUsers()) === 0,
      registrationOpen: config.ALLOW_REGISTRATION,
    }));
  };
