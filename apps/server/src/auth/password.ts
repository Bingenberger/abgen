import { hash, verify } from '@node-rs/argon2';

/**
 * Argon2id mit den empfohlenen Parametern (OWASP): 19 MiB Speicher,
 * zwei Durchgänge, Parallelität 1.
 */
const OPTIONS = { memoryCost: 19_456, timeCost: 2, parallelism: 1 } as const;

export const MIN_PASSWORD_LENGTH = 10;

export async function hashPassword(password: string): Promise<string> {
  return hash(password, OPTIONS);
}

export async function verifyPassword(stored: string, password: string): Promise<boolean> {
  try {
    return await verify(stored, password, OPTIONS);
  } catch {
    return false;
  }
}

/** Prüft die Mindestanforderungen an ein Passwort (deutsche Meldung). */
export function checkPassword(password: string): string | null {
  if (password.length < MIN_PASSWORD_LENGTH) {
    return `Das Passwort muss mindestens ${MIN_PASSWORD_LENGTH} Zeichen haben.`;
  }
  return null;
}
