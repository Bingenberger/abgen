import { randomBytes } from 'node:crypto';
import type { FastifyRequest } from 'fastify';
import { hashToken } from './session.js';
import type { DocumentRecord, Storage } from '../repositories/index.js';
import { currentUser } from '../routes/auth.js';

/** Gültigkeit eines Render-Tokens: lang genug für einen PDF-Lauf. */
export const RENDER_TOKEN_TTL_MS = 5 * 60 * 1000;

export interface NewShareToken {
  token: string;
  hash: string;
}

export function createShareToken(): NewShareToken {
  const token = randomBytes(24).toString('base64url');
  return { token, hash: hashToken(token) };
}

/**
 * Lesezugriff auf ein Dokument: entweder angemeldet und Besitzerin oder mit
 * einem gültigen Token (Freigabe-Link oder Auftrag des PDF-Dienstes).
 */
export async function readableDocument(
  request: FastifyRequest,
  storage: Storage,
  documentId: string,
  token: string | undefined,
): Promise<DocumentRecord | null> {
  if (token) {
    const share = await storage.shares.find(hashToken(token));
    if (!share || share.documentId !== documentId) return null;
    return storage.documents.getAny(documentId);
  }
  const user = await currentUser(request, storage);
  if (!user) return null;
  return storage.documents.get(user.id, documentId);
}
