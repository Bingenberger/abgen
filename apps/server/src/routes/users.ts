import { randomBytes } from 'node:crypto';
import { newId } from '@abgen/model';
import type { FastifyPluginAsync, FastifyReply, FastifyRequest } from 'fastify';
import { z } from 'zod';
import { currentUser, publicUser } from './auth.js';
import { checkPassword, hashPassword } from '../auth/password.js';
import type { Storage, UserRecord } from '../repositories/index.js';

const createSchema = z.object({
  email: z
    .string()
    .trim()
    .toLowerCase()
    .pipe(z.email({ error: 'Bitte eine E-Mail-Adresse angeben.' })),
  displayName: z.string().trim().min(1, { error: 'Bitte einen Namen angeben.' }),
  role: z.enum(['admin', 'teacher']).default('teacher'),
  /** Ohne Angabe vergibt der Server ein Einmal-Passwort. */
  password: z.string().optional(),
});

const patchSchema = z.object({
  displayName: z.string().trim().min(1).optional(),
  email: z.string().trim().toLowerCase().pipe(z.email()).optional(),
  role: z.enum(['admin', 'teacher']).optional(),
  active: z.boolean().optional(),
});

/** Lesbares Einmal-Passwort zum Weitergeben (Vorgabe V5). */
export function oneTimePassword(): string {
  const words = ['Wiese', 'Katze', 'Fahrrad', 'Birne', 'Stern', 'Wolke', 'Pinsel', 'Brücke'];
  const bytes = randomBytes(4);
  const pick = (index: number) => words[bytes[index]! % words.length]!;
  return `${pick(0)}-${pick(1)}-${String(1000 + (bytes.readUInt16BE(2) % 9000))}`;
}

export interface UserRoutesOptions {
  storage: Storage;
}

/**
 * Kontoverwaltung durch die betreuende Person (Vorgabe V5): Konten anlegen,
 * ändern, sperren und Passwörter zurücksetzen.
 */
export const userRoutes =
  ({ storage }: UserRoutesOptions): FastifyPluginAsync =>
  async (app) => {
    const requireAdmin = async (
      request: FastifyRequest,
      reply: FastifyReply,
    ): Promise<UserRecord | null> => {
      const user = await currentUser(request, storage);
      if (!user) {
        await reply.status(401).send({ error: 'Nicht angemeldet' });
        return null;
      }
      if (user.role !== 'admin') {
        await reply.status(403).send({
          error: 'Keine Berechtigung',
          message: 'Konten verwaltet die Person, die die Instanz betreut.',
        });
        return null;
      }
      return user;
    };

    app.get('/api/users', async (request, reply) => {
      const admin = await requireAdmin(request, reply);
      if (!admin) return reply;
      const users = await storage.users.listUsers();
      return { users: users.map(publicUser) };
    });

    app.post('/api/users', async (request, reply) => {
      const admin = await requireAdmin(request, reply);
      if (!admin) return reply;
      const parsed = createSchema.safeParse(request.body);
      if (!parsed.success) {
        return reply.status(400).send({
          error: 'Angaben unvollständig',
          problems: parsed.error.issues.map((issue) => ({
            path: issue.path.join('.'),
            message: issue.message,
          })),
        });
      }
      if (await storage.users.findUserByEmail(parsed.data.email)) {
        return reply.status(409).send({
          error: 'E-Mail bereits vergeben',
          message: 'Für diese E-Mail-Adresse gibt es schon ein Konto.',
        });
      }
      const password = parsed.data.password ?? oneTimePassword();
      const problem = checkPassword(password);
      if (problem) return reply.status(400).send({ error: 'Passwort zu kurz', message: problem });

      const user = await storage.users.createUser({
        id: newId(),
        email: parsed.data.email,
        displayName: parsed.data.displayName,
        passwordHash: await hashPassword(password),
        role: parsed.data.role,
        // Das Einmal-Passwort wird bei der ersten Anmeldung geändert.
        mustChangePassword: true,
        active: true,
      });
      return reply.status(201).send({ user: publicUser(user), password });
    });

    app.patch('/api/users/:id', async (request, reply) => {
      const admin = await requireAdmin(request, reply);
      if (!admin) return reply;
      const { id } = z.object({ id: z.string().min(1) }).parse(request.params);
      const parsed = patchSchema.safeParse(request.body);
      if (!parsed.success) return reply.status(400).send({ error: 'Ungültige Angaben' });

      // Die letzte Betreuung darf sich nicht selbst die Rechte nehmen.
      if ((parsed.data.role === 'teacher' || parsed.data.active === false) && id === admin.id) {
        return reply.status(400).send({
          error: 'Nicht möglich',
          message: 'Das eigene Konto kann die Verwaltungsrechte nicht abgeben.',
        });
      }

      const user = await storage.users.updateUser(id, {
        ...(parsed.data.displayName !== undefined ? { displayName: parsed.data.displayName } : {}),
        ...(parsed.data.email !== undefined ? { email: parsed.data.email } : {}),
        ...(parsed.data.role !== undefined ? { role: parsed.data.role } : {}),
        ...(parsed.data.active !== undefined ? { active: parsed.data.active } : {}),
      });
      if (!user) return reply.status(404).send({ error: 'Konto nicht gefunden' });
      if (parsed.data.active === false || parsed.data.role !== undefined)
        await storage.users.deleteSessionsForUser(id);
      return { user: publicUser(user) };
    });

    app.post('/api/users/:id/password', async (request, reply) => {
      const admin = await requireAdmin(request, reply);
      if (!admin) return reply;
      const { id } = z.object({ id: z.string().min(1) }).parse(request.params);
      const user = await storage.users.findUserById(id);
      if (!user) return reply.status(404).send({ error: 'Konto nicht gefunden' });

      const password = oneTimePassword();
      await storage.users.setPassword(id, await hashPassword(password), true);
      // Zurücksetzen beendet alle Sitzungen des Kontos.
      await storage.users.deleteSessionsForUser(id);
      return { password, user: publicUser({ ...user, mustChangePassword: true }) };
    });
  };
