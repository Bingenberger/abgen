import { request, type FullConfig } from '@playwright/test';

/** Zugangsdaten der Instanzbetreuung für die Tests der Kontoverwaltung. */
export const ADMIN_EMAIL = 'instanzbetreuung@schule.example';
export const ADMIN_PASSWORD = 'Arbeitsblatt-2026';

/**
 * Legt vor allen Tests das erste Konto an. Es betreut die Instanz (Vorgabe V5)
 * und ist damit das einzige Konto mit Kontoverwaltung – die übrigen Tests
 * melden sich als Lehrkraft an.
 */
export default async function globalSetup(config: FullConfig): Promise<void> {
  const baseURL = config.projects[0]?.use.baseURL ?? 'http://127.0.0.1:4173';
  const context = await request.newContext({
    baseURL,
    extraHTTPHeaders: { 'X-Abgen-Request': '1' },
  });
  try {
    const response = await context.post('/api/auth/register', {
      data: {
        email: ADMIN_EMAIL,
        password: ADMIN_PASSWORD,
        displayName: 'Instanzbetreuung',
      },
    });
    if (![201, 409, 403].includes(response.status())) {
      throw new Error(`Erstes Konto konnte nicht angelegt werden: ${response.status()}`);
    }
  } finally {
    await context.dispose();
  }
}
