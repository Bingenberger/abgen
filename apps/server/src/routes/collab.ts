import { z } from 'zod';
import type { FastifyPluginAsync } from 'fastify';
import * as Y from 'yjs';
import { parseDocument } from '@abgen/model';
import { currentUser } from './auth.js';
import type { Storage } from '../repositories/index.js';
import {
  activeCollaboration,
  closeCollaboration,
  seededDocument,
  snapshotBody,
} from '../platform/collab-state.js';

export const MESSAGE_STATE = 0;
export const MESSAGE_UPDATE = 1;
export const MESSAGE_PRESENCE = 2;
export function frame(type: number, payload: Uint8Array): Uint8Array {
  const out = new Uint8Array(payload.length + 1);
  out[0] = type;
  out.set(payload, 1);
  return out;
}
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
  tail: Promise<void>;
  closed: boolean;
  closing: boolean;
}
const presenceSchema = z.object({
  id: z.string().min(1).max(64),
  name: z.string().max(120),
  color: z.string().regex(/^#[0-9a-fA-F]{6}$/),
  itemId: z.string().max(128).optional(),
});
const rooms = new Map<string, Room>();
const loads = new Map<string, Promise<Room>>();
let draining = false;
let pendingBytes = 0;
let pendingUpdates = 0;

async function roomFor(id: string, storage: Storage): Promise<Room> {
  const existing = rooms.get(id);
  if (existing) return existing;
  const loading = loads.get(id);
  if (loading) return loading;
  if (rooms.size + loads.size >= 32) throw new Error('Collaboration room limit');
  const promise = (async () => {
    const record = await storage.documents.getAny(id);
    if (!record) throw new Error('Document missing');
    const snapshot = await storage.collab.load(id);
    const doc = snapshot ? new Y.Doc() : seededDocument(record.body);
    if (snapshot) Y.applyUpdate(doc, snapshot);
    const room: Room = {
      doc,
      sockets: new Set(),
      tail: Promise.resolve(),
      closed: false,
      closing: false,
    };
    rooms.set(id, room);
    activeCollaboration.add(id);
    closeCollaboration.set(id, async () => {
      room.closing = true;
      for (const socket of room.sockets) socket.close(1001, 'Dokument wird neu geladen');
      await room.tail;
      room.closed = true;
      room.doc.destroy();
      rooms.delete(id);
      activeCollaboration.delete(id);
      closeCollaboration.delete(id);
    });
    return room;
  })();
  loads.set(id, promise);
  try {
    return await promise;
  } finally {
    loads.delete(id);
  }
}
export async function drainCollaboration(): Promise<void> {
  draining = true;
  await Promise.all([...loads.values()].map((promise) => promise.catch(() => undefined)));
  await Promise.all([...closeCollaboration.values()].map((close) => close()));
}
export function clearRooms(): void {
  for (const room of rooms.values()) {
    room.closed = true;
    room.doc.destroy();
  }
  rooms.clear();
  loads.clear();
  activeCollaboration.clear();
  closeCollaboration.clear();
  draining = false;
}
export const collabRoutes =
  ({ storage }: { storage: Storage }): FastifyPluginAsync =>
  async (app) => {
    if (rooms.size === 0 && loads.size === 0) draining = false;
    app.addHook('preClose', async () => {
      await drainCollaboration();
    });
    app.get('/_platform/collab-status', async (request, reply) => {
      if (
        !['127.0.0.1', '::1', '::ffff:127.0.0.1'].includes(request.raw.socket.remoteAddress ?? '')
      )
        return reply.code(404).send();
      return { pendingUpdates, pendingBytes, rooms: rooms.size, draining };
    });
    app.post('/_platform/prepare-stop', async (request, reply) => {
      if (
        !['127.0.0.1', '::1', '::ffff:127.0.0.1'].includes(request.raw.socket.remoteAddress ?? '')
      )
        return reply.code(404).send();
      await drainCollaboration();
      return { pendingUpdates, pendingBytes, draining };
    });
    app.post('/_platform/cancel-stop', async (request, reply) => {
      if (
        !['127.0.0.1', '::1', '::ffff:127.0.0.1'].includes(request.raw.socket.remoteAddress ?? '')
      )
        return reply.code(404).send();
      draining = false;
      return { draining };
    });
    app.get('/api/collab/:id', { websocket: true }, (connection, request) => {
      const socket = connection as unknown as Peer;
      const id = (request.params as { id: string }).id;
      let closed = false;
      const timer = setInterval(() => {
        void currentUser(request, storage)
          .then((user) => {
            if (!user) socket.close(1008, 'Anmeldung abgelaufen');
          })
          .catch(() => socket.close(1013, 'Dienst derzeit nicht bereit'));
      }, 15000);
      timer.unref();
      const joined = (async (): Promise<Room | null> => {
        if (draining || !id || id.length > 128) {
          socket.close(1013, 'Wartung');
          return null;
        }
        const user = await currentUser(request, storage);
        const record = user ? await storage.documents.getAny(id) : null;
        if (!user || !record || (record.ownerId !== user.id && !record.sharedWithSchool)) {
          socket.close(1008, 'Kein Zugriff');
          return null;
        }
        const room = await roomFor(id, storage);
        if (closed || room.closed || room.closing || room.sockets.size >= 16) {
          socket.close(1013, 'Raum belegt');
          return null;
        }
        room.sockets.add(socket);
        socket.send(frame(MESSAGE_UPDATE, Y.encodeStateAsUpdate(room.doc)));
        socket.send(frame(MESSAGE_STATE, Y.encodeStateVector(room.doc)));
        return room;
      })().catch(() => {
        socket.close(1013, 'Dienst derzeit nicht bereit');
        return null;
      });
      socket.on('message', (raw) => {
        if (
          closed ||
          draining ||
          raw.length === 0 ||
          raw.length > 1024 * 1024 ||
          pendingUpdates >= 64 ||
          pendingBytes + raw.length > 16 * 1024 * 1024
        ) {
          socket.close(1013, 'Anfrage derzeit nicht möglich');
          return;
        }
        pendingUpdates++;
        pendingBytes += raw.length;
        void joined
          .then((room) => {
            if (!room) return;
            room.tail = room.tail
              .then(async () => {
                if (room.closed) return;
                const user = await currentUser(request, storage);
                const record = user ? await storage.documents.getAny(id) : null;
                if (!user || !record || (record.ownerId !== user.id && !record.sharedWithSchool)) {
                  socket.close(1008, 'Kein Zugriff');
                  return;
                }
                const data = new Uint8Array(raw);
                const type = data[0];
                const payload = data.subarray(1);
                if (type === MESSAGE_STATE) {
                  if (socket.readyState === socket.OPEN)
                    socket.send(frame(MESSAGE_UPDATE, Y.encodeStateAsUpdate(room.doc, payload)));
                  return;
                }
                if (type === MESSAGE_UPDATE) {
                  const candidate = new Y.Doc();
                  try {
                    Y.applyUpdate(candidate, Y.encodeStateAsUpdate(room.doc));
                    Y.applyUpdate(candidate, payload);
                    const snapshot = Y.encodeStateAsUpdate(candidate);
                    if (snapshot.byteLength > 4 * 1024 * 1024) throw new Error('Snapshot limit');
                    const body = snapshotBody(snapshot);
                    if (!body) throw new Error('Document missing from snapshot');
                    parseDocument(body);
                    await storage.collab.save(id, snapshot);
                    Y.applyUpdate(room.doc, payload);
                  } finally {
                    candidate.destroy();
                  }
                  // Peers only see an update after its durable commit.
                  for (const peer of room.sockets)
                    if (peer !== socket && peer.readyState === peer.OPEN)
                      peer.send(frame(MESSAGE_UPDATE, payload));
                  return;
                }
                if (type === MESSAGE_PRESENCE && payload.length <= 4096) {
                  const presence = presenceSchema.parse(
                    JSON.parse(new TextDecoder().decode(payload)),
                  );
                  const sanitized = new TextEncoder().encode(JSON.stringify(presence));
                  for (const peer of room.sockets)
                    if (peer !== socket && peer.readyState === peer.OPEN)
                      peer.send(frame(MESSAGE_PRESENCE, sanitized));
                }
              })
              .catch(() => {
                socket.close(1013, 'Änderung nicht übernommen');
              });
            return room.tail;
          })
          .finally(() => {
            pendingUpdates--;
            pendingBytes -= raw.length;
          })
          .catch(() => undefined);
      });
      socket.on('close', () => {
        closed = true;
        clearInterval(timer);
        void joined.then(async (room) => {
          if (!room) return;
          room.sockets.delete(socket);
          await room.tail;
          if (room.sockets.size === 0 && rooms.get(id) === room) {
            room.closed = true;
            room.doc.destroy();
            rooms.delete(id);
            activeCollaboration.delete(id);
            closeCollaboration.delete(id);
          }
        });
      });
    });
  };
