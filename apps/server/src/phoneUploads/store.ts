import { randomBytes } from 'node:crypto';

/**
 * Bilder vom Smartphone: Ein Link (Token) gehört einer angemeldeten Person und
 * gilt 15 Minuten. Bilder liegen nur im Arbeitsspeicher und verfallen mit dem
 * Link – erst die Lehrkraft legt sie mit Lizenzangaben ins Bildlager.
 * Annahme: ein Serverprozess.
 */

export const PHONE_UPLOAD_TTL_MS = 15 * 60 * 1000;
export const PHONE_UPLOAD_MAX_IMAGES = 20;
export const PHONE_UPLOAD_MAX_BYTES = 10 * 1024 * 1024;
export const PHONE_UPLOAD_TYPES = ['image/png', 'image/jpeg', 'image/webp'] as const;
/** Höchstzahl gleichzeitig offener Links (Schutz des Arbeitsspeichers). */
const MAX_OPEN_LINKS = 200;

export interface PhoneImage {
  data: Buffer;
  mime: string;
}

interface Entry {
  userId: string;
  expiresAt: number;
  images: PhoneImage[];
}

export class PhoneUploadStore {
  private readonly entries = new Map<string, Entry>();

  private sweep(now: number): void {
    for (const [token, entry] of this.entries) {
      if (entry.expiresAt <= now) this.entries.delete(token);
    }
  }

  private open(token: string, now: number): Entry | null {
    this.sweep(now);
    return this.entries.get(token) ?? null;
  }

  create(userId: string, now = Date.now()): { token: string; expiresAt: number } {
    this.sweep(now);
    // Sind zu viele Links offen, fällt der älteste weg.
    if (this.entries.size >= MAX_OPEN_LINKS) {
      const oldest = this.entries.keys().next().value;
      if (oldest) this.entries.delete(oldest);
    }
    const token = randomBytes(24).toString('base64url');
    const expiresAt = now + PHONE_UPLOAD_TTL_MS;
    this.entries.set(token, { userId, expiresAt, images: [] });
    return { token, expiresAt };
  }

  /** Bild ablegen: Anzahl danach, `unknown` (kein gültiger Link) oder `full`. */
  add(token: string, image: PhoneImage, now = Date.now()): number | 'unknown' | 'full' {
    const entry = this.open(token, now);
    if (!entry) return 'unknown';
    if (entry.images.length >= PHONE_UPLOAD_MAX_IMAGES) return 'full';
    entry.images.push(image);
    return entry.images.length;
  }

  /** Gibt es diesen Link (für die Handy-Seite)? */
  exists(token: string, now = Date.now()): { count: number; expiresAt: number } | null {
    const entry = this.open(token, now);
    return entry ? { count: entry.images.length, expiresAt: entry.expiresAt } : null;
  }

  list(token: string, userId: string, now = Date.now()) {
    const entry = this.open(token, now);
    if (!entry || entry.userId !== userId) return null;
    return {
      expiresAt: entry.expiresAt,
      images: entry.images.map((image, index) => ({
        index,
        mime: image.mime,
        size: image.data.length,
      })),
    };
  }

  get(token: string, userId: string, index: number, now = Date.now()): PhoneImage | null {
    const entry = this.open(token, now);
    if (!entry || entry.userId !== userId) return null;
    return entry.images[index] ?? null;
  }
}
