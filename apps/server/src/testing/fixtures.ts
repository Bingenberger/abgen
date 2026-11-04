/** Explicit synthetic setup for unit tests; never used by a production entry point. */
import type { FastifyInstance, LightMyRequestResponse } from 'fastify';
import { newId } from '@abgen/model';
import type { Storage } from '../repositories/index.js';
import { hashPassword } from '../auth/password.js';

export async function initialAccount(
  app: FastifyInstance,
  storage: Storage,
  input: {
    email: string;
    password: string;
    displayName: string;
  },
): Promise<LightMyRequestResponse> {
  if (await storage.users.countUsers())
    throw new Error('Synthetic initial account requires empty storage');
  await storage.users.createUser({
    id: newId(),
    email: input.email,
    displayName: input.displayName,
    passwordHash: await hashPassword(input.password),
    role: 'admin',
    active: true,
    mustChangePassword: false,
  });
  return app.inject({
    method: 'POST',
    url: '/api/auth/login',
    headers: { 'X-Abgen-Request': '1' },
    payload: { email: input.email, password: input.password },
  });
}
