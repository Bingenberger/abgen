import type { FastifyPluginAsync } from 'fastify';
import * as Y from 'yjs';
import { z } from 'zod';
import { currentUser } from './auth.js';
import type { Storage } from '../repositories/index.js';

/**
 * Gemeinsames Bearbeiten (Phase 8.4). Der Server hält je Blatt ein Yjs-Dokument
 * im Speicher und verteilt die Änderungen an alle, die daran arbeiten.
 * Gespeichert wird weiterhin über das normale Autosave der Lehrkräfte – der
 * Server ist nur die Vermittlung.
 *
 * Nachrichtenformat (binär, erstes Byte ist die Art):
 *   0 = Zustandsvektor („das habe ich schon“)
 *   1 = Änderung (Yjs-Update)
 *   2 = Anwesenheit (JSON: Name, Farbe, ausgewähltes Feld)
 */

export const MESSAGE_STATE = 0;
export const MESSAGE_UPDATE = 1;
export const MESSAGE_PRESENCE = 2;

export function frame(type: number, payload: Uint8Array): Uint8Array {
  const out = new Uint8Array(payload.length + 1);
  out[0] = type;
  out.set(payload, 1);
  return out;
}

/** Die Teilmenge der WebSocket-Schnittstelle, die hier gebraucht wird. */
interface Peer {
  readonly readyState: number;
  readonly OPEN: number;
  send(data: Uint8Array): void;
  close(code?: number, reason?: string): void;
  on(event: 'message', handler: (raw: Buffer) => void): void;
  on(event: 'close', handler: () => void): void;
}

interface Room {
  doc: Y.Doc;
  sockets: Set<Peer>;
}

const rooms = new Map<string, Room>();

/** Raum eines Blattes; wird beim ersten Zugriff angelegt. */
export function roomFor(documentId: string): Room {
  const existing = rooms.get(documentId);
  if (existing) return existing;
  const room: Room = { doc: new Y.Doc(), sockets: new Set() };
  rooms.set(documentId, room);
  return room;
}

/** Nur für Tests: alle Räume vergessen. */
export function clearRooms(): void {
  rooms.clear();
}

export interface CollabRoutesOptions {
  storage: Storage;
}

export const collabRoutes =
  ({ storage }: CollabRoutesOptions): FastifyPluginAsync =>
  async (app) => {
    app.get('/api/collab/:id', { websocket: true }, async (connection, request) => {
      const socket = connection as unknown as Peer;
      const params = z.object({ id: z.string().min(1) }).safeParse(request.params);
      if (!params.success) {
        socket.close(1008, 'Ungültige Adresse');
        return;
      }

      // Mitarbeiten darf, wer das Blatt öffnen darf: Besitzerin oder Schule.
      const user = await currentUser(request, storage);
      const record = user ? await storage.documents.getAny(params.data.id) : null;
      const allowed =
        !!user && !!record && (record.ownerId === user.id || record.sharedWithSchool === true);
      if (!allowed) {
        socket.close(1008, 'Kein Zugriff');
        return;
      }

      const room = roomFor(params.data.id);
      room.sockets.add(socket);

      const onUpdate = (update: Uint8Array, origin: unknown) => {
        for (const peer of room.sockets) {
          if (peer === origin || peer.readyState !== peer.OPEN) continue;
          peer.send(frame(MESSAGE_UPDATE, update));
        }
      };
      room.doc.on('update', onUpdate);

      // Erst den eigenen Zustand anbieten, dann den des Gegenübers erfragen.
      socket.send(frame(MESSAGE_UPDATE, Y.encodeStateAsUpdate(room.doc)));
      socket.send(frame(MESSAGE_STATE, Y.encodeStateVector(room.doc)));

      socket.on('message', (raw: Buffer) => {
        const data = new Uint8Array(raw);
        if (data.length < 1) return;
        const type = data[0];
        const payload = data.subarray(1);

        if (type === MESSAGE_STATE) {
          socket.send(frame(MESSAGE_UPDATE, Y.encodeStateAsUpdate(room.doc, payload)));
          return;
        }
        if (type === MESSAGE_UPDATE) {
          Y.applyUpdate(room.doc, payload, socket);
          return;
        }
        if (type === MESSAGE_PRESENCE) {
          for (const peer of room.sockets) {
            if (peer === socket || peer.readyState !== peer.OPEN) continue;
            peer.send(frame(MESSAGE_PRESENCE, payload));
          }
        }
      });

      socket.on('close', () => {
        room.doc.off('update', onUpdate);
        room.sockets.delete(socket);
        // Leere Räume geben ihren Speicher wieder frei.
        if (room.sockets.size === 0) rooms.delete(params.data.id);
      });
    });
  };
