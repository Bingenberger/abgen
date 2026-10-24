import { createHash, randomBytes, timingSafeEqual } from 'node:crypto';

export const SESSION_COOKIE = 'abgen_session';

/** Sitzungsdauer: 30 Tage. */
export const SESSION_TTL_MS = 30 * 24 * 60 * 60 * 1000;

export interface SessionToken {
  /** Wird im Cookie gespeichert. */
  token: string;
  /** Wird in der Datenbank gespeichert. */
  hash: string;
}

export function createSessionToken(): SessionToken {
  const token = randomBytes(32).toString('base64url');
  return { token, hash: hashToken(token) };
}

export function hashToken(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}

export function tokensMatch(a: string, b: string): boolean {
  const left = Buffer.from(a);
  const right = Buffer.from(b);
  return left.length === right.length && timingSafeEqual(left, right);
}

export function sessionExpiry(now = new Date()): Date {
  return new Date(now.getTime() + SESSION_TTL_MS);
}

export const sessionCookieOptions = (secure: boolean) =>
  ({
    httpOnly: true,
    sameSite: 'lax' as const,
    secure,
    path: '/',
    maxAge: SESSION_TTL_MS / 1000,
  }) satisfies Record<string, unknown>;
