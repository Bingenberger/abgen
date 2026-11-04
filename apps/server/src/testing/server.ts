import { newId } from '@abgen/model';
import { buildApp } from '../app.js';
import { loadConfig } from '../config.js';
import { createMemoryStorage } from '../repositories/index.js';
import { hashPassword } from '../auth/password.js';

async function main(): Promise<void> {
  if (process.env.NODE_ENV !== 'test') throw new Error('Synthetic fixture entry only');
  const email = process.env.ABGEN_FIXTURE_EMAIL;
  const password = process.env.ABGEN_FIXTURE_PASSWORD;
  if (!email || !password) throw new Error('Explicit synthetic credentials required');
  const config = loadConfig({ ...process.env, STORAGE: 'memory', ALLOW_REGISTRATION: 'true' });
  const storage = createMemoryStorage();
  await storage.users.createUser({
    id: newId(),
    email,
    displayName: 'Synthetic instance operator',
    passwordHash: await hashPassword(password),
    role: 'admin',
    active: true,
    mustChangePassword: false,
  });
  const app = await buildApp({ config, storage });
  for (const signal of ['SIGINT', 'SIGTERM'] as const)
    process.once(signal, () => {
      void app.close().then(() => process.exit(0));
    });
  await app.listen({ host: config.HOST, port: config.PORT });
}
void main().catch(() => {
  console.error('Explicit synthetic test fixture could not start.');
  process.exitCode = 1;
});
