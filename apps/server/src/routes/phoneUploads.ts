import type { FastifyPluginAsync } from 'fastify';
import { currentUser } from './auth.js';
import type { Storage } from '../repositories/index.js';
import {
  PHONE_UPLOAD_MAX_BYTES,
  PHONE_UPLOAD_TYPES,
  PhoneUploadStore,
} from '../phoneUploads/store.js';

export interface PhoneUploadRoutesOptions {
  storage: Storage;
  store?: PhoneUploadStore;
}

const TOKEN = /^[\w-]{32}$/;

/** Bilder vom Smartphone per QR-Code-Link (ohne Anmeldung am Handy). */
export const phoneUploadRoutes =
  ({ storage, store = new PhoneUploadStore() }: PhoneUploadRoutesOptions): FastifyPluginAsync =>
  async (app) => {
    app.post('/api/phone-uploads', async (request, reply) => {
      const user = await currentUser(request, storage);
      if (!user) return reply.status(401).send({ error: 'Nicht angemeldet' });
      return reply.status(201).send(store.create(user.id));
    });

    // Handy-Seite: Gilt der Link noch?
    app.get<{ Params: { token: string } }>(
      '/api/phone-uploads/:token/status',
      async (request, reply) => {
        const found = TOKEN.test(request.params.token) ? store.exists(request.params.token) : null;
        if (!found) return reply.status(404).send({ error: 'Dieser Link ist abgelaufen.' });
        return found;
      },
    );

    app.post<{ Params: { token: string } }>('/api/phone-uploads/:token', async (request, reply) => {
      const { token } = request.params;
      if (!TOKEN.test(token) || !store.exists(token)) {
        return reply.status(404).send({ error: 'Dieser Link ist abgelaufen.' });
      }
      const upload = await request.file({ limits: { fileSize: PHONE_UPLOAD_MAX_BYTES } });
      if (!upload) return reply.status(400).send({ error: 'Kein Bild empfangen.' });
      if (!(PHONE_UPLOAD_TYPES as readonly string[]).includes(upload.mimetype)) {
        upload.file.resume();
        return reply.status(415).send({ error: 'Bitte ein Foto (JPG, PNG oder WebP) senden.' });
      }
      const data = await upload.toBuffer().catch(() => null);
      if (!data || upload.file.truncated) {
        return reply.status(413).send({ error: 'Das Bild ist zu groß (höchstens 10 MB).' });
      }
      const result = store.add(token, { data, mime: upload.mimetype });
      if (result === 'unknown')
        return reply.status(404).send({ error: 'Dieser Link ist abgelaufen.' });
      if (result === 'busy') {
        return reply
          .status(503)
          .send({ error: 'Der Server ist gerade ausgelastet. Bitte gleich noch einmal senden.' });
      }
      if (result === 'full') {
        return reply.status(429).send({ error: 'Über diesen Link gehen höchstens 20 Bilder.' });
      }
      return reply.status(201).send({ count: result });
    });

    app.get<{ Params: { token: string } }>('/api/phone-uploads/:token', async (request, reply) => {
      const user = await currentUser(request, storage);
      if (!user) return reply.status(401).send({ error: 'Nicht angemeldet' });
      const list = TOKEN.test(request.params.token)
        ? store.list(request.params.token, user.id)
        : null;
      if (!list) return reply.status(404).send({ error: 'Dieser Link ist abgelaufen.' });
      return list;
    });

    app.get<{ Params: { token: string; index: string } }>(
      '/api/phone-uploads/:token/:index',
      async (request, reply) => {
        const user = await currentUser(request, storage);
        if (!user) return reply.status(401).send({ error: 'Nicht angemeldet' });
        const index = Number.parseInt(request.params.index, 10);
        const image =
          TOKEN.test(request.params.token) && Number.isInteger(index)
            ? store.get(request.params.token, user.id, index)
            : null;
        if (!image) return reply.status(404).send({ error: 'Bild nicht gefunden' });
        return reply
          .header('Content-Type', image.mime)
          .header('Cache-Control', 'private, no-store')
          .header('X-Content-Type-Options', 'nosniff')
          .send(image.data);
      },
    );
  };
