import * as Y from 'yjs';
import {
  readCollaborativeDocument,
  upgradeDocument,
  writeCollaborativeDocument,
  type WorksheetDocument,
} from '@abgen/model';
import { useEditorStore } from './editorStore.js';
import { settlePendingTextsNow } from './settle.js';

/**
 * Gemeinsames Bearbeiten (Phase 8.4). Das Dokument liegt zusätzlich in einem
 * Yjs-Dokument: Felder einzeln in `items`, ihre Reihenfolge je Seite in
 * `order`, alles Übrige in `meta`. Dadurch stören sich zwei Lehrkräfte nicht,
 * solange sie verschiedene Felder bearbeiten.
 */

export const MESSAGE_STATE = 0;
export const MESSAGE_UPDATE = 1;
export const MESSAGE_PRESENCE = 2;

export interface Presence {
  /** Zufälliges Kürzel der Sitzung, kein Klarname. */
  id: string;
  name: string;
  color: string;
  /** Gerade ausgewähltes Feld. */
  itemId?: string;
}

export interface CollabHandle {
  /** Verbindung beenden. */
  stop(): void;
  /** Anwesenheit melden (Auswahl, Name). */
  announce(presence: Partial<Presence>): void;
  /** Wer ist noch da? */
  peers(): Presence[];
}

const PRESENCE_COLORS = ['#1f5fbf', '#c0392b', '#2b9e63', '#8e44ad', '#e08b1e', '#117a8b'];

function frame(type: number, payload: Uint8Array): ArrayBuffer {
  const out = new Uint8Array(new ArrayBuffer(payload.length + 1));
  out[0] = type;
  out.set(payload, 1);
  return out.buffer;
}

export const writeDocument = writeCollaborativeDocument;
/**
 * Gemeinsamen Stand lesen. Er kann noch im alten Format vorliegen (Yjs-Stand
 * vor Schemaversion 2): dann umwandeln und umgewandelte Texte einmessen.
 */
export function readDocument(doc: Y.Doc): WorksheetDocument | null {
  const raw = readCollaborativeDocument(doc);
  if (!raw) return null;
  return settlePendingTextsNow(upgradeDocument(raw) as WorksheetDocument);
}

export interface StartCollabOptions {
  documentId: string;
  name: string;
  /** Adresse überschreiben (Tests). */
  url?: string;
  onPeers?(peers: Presence[]): void;
  onStatus?(status: 'verbunden' | 'getrennt'): void;
}

/**
 * Verbindung aufbauen und den Editor mit dem Yjs-Dokument verbinden.
 * Lokale Änderungen gehen hinaus, fremde Änderungen kommen herein.
 */
export function startCollaboration(options: StartCollabOptions): CollabHandle {
  const doc = new Y.Doc();
  const sessionId = Math.random().toString(36).slice(2, 8);
  const self: Presence = {
    id: sessionId,
    name: options.name,
    color: PRESENCE_COLORS[Math.floor(Math.random() * PRESENCE_COLORS.length)]!,
  };
  const others = new Map<string, Presence>();

  const address =
    options.url ??
    `${window.location.protocol === 'https:' ? 'wss' : 'ws'}://${window.location.host}/api/collab/${options.documentId}`;
  const socket = new WebSocket(address);
  socket.binaryType = 'arraybuffer';

  const initialDocument = useEditorStore.getState().document;
  let pendingDocument: WorksheetDocument | null = null;
  let synchronized = false;
  let applyingRemote = false;
  let stopped = false;

  const send = (type: number, payload: Uint8Array) => {
    if (socket.readyState === WebSocket.OPEN) socket.send(frame(type, payload));
  };

  socket.addEventListener('open', () => {
    send(MESSAGE_STATE, Y.encodeStateVector(doc));
    // Eigenen Stand anbieten und sich vorstellen.
    send(MESSAGE_UPDATE, Y.encodeStateAsUpdate(doc));
    send(MESSAGE_PRESENCE, new TextEncoder().encode(JSON.stringify(self)));
  });

  socket.addEventListener('close', () => {
    options.onStatus?.('getrennt');
  });

  socket.addEventListener('message', (event: MessageEvent<ArrayBuffer>) => {
    const data = new Uint8Array(event.data);
    if (data.length < 1) return;
    const type = data[0];
    const payload = data.subarray(1);

    if (type === MESSAGE_STATE) {
      send(MESSAGE_UPDATE, Y.encodeStateAsUpdate(doc, payload));
      return;
    }
    if (type === MESSAGE_UPDATE) {
      Y.applyUpdate(doc, payload, 'remote');
      if (!synchronized) {
        synchronized = true;
        const pending = pendingDocument;
        if (pending) {
          const before = new Y.Doc();
          const desired = new Y.Doc();
          try {
            writeDocument(before, initialDocument, 'initial');
            writeDocument(desired, pending, 'pending');
            doc.transact(() => {
              for (const name of ['items', 'order', 'meta']) {
                const old = before.getMap<string>(name),
                  next = desired.getMap<string>(name),
                  target = doc.getMap<string>(name);
                for (const key of new Set([...old.keys(), ...next.keys()])) {
                  if (old.get(key) === next.get(key)) continue;
                  const value = next.get(key);
                  if (value === undefined) target.delete(key);
                  else target.set(key, value);
                }
              }
            }, 'local');
            const merged = readDocument(doc);
            if (merged) {
              applyingRemote = true;
              try {
                useEditorStore.getState().load(merged, useEditorStore.getState().remoteId);
              } finally {
                applyingRemote = false;
              }
            }
          } finally {
            before.destroy();
            desired.destroy();
          }
          pendingDocument = null;
        }
        options.onStatus?.('verbunden');
      }
      return;
    }
    if (type === MESSAGE_PRESENCE) {
      const presence = JSON.parse(new TextDecoder().decode(payload)) as Presence;
      others.set(presence.id, presence);
      options.onPeers?.([...others.values()]);
    }
  });

  // Fremde Änderungen in den Editor übernehmen.
  doc.on('update', (update: Uint8Array, origin: unknown) => {
    if (origin !== 'remote') {
      send(MESSAGE_UPDATE, update);
      return;
    }
    const next = readDocument(doc);
    if (!next) return;
    applyingRemote = true;
    try {
      // Ohne neue Historie: fremde Änderungen sind kein eigener Schritt.
      useEditorStore.getState().load(next, useEditorStore.getState().remoteId);
    } finally {
      applyingRemote = false;
    }
  });

  // Den eigenen Stand hineinschreiben und auf Änderungen hören.
  // Initial content arrives from the durable server room before local edits are sent.
  const unsubscribe = useEditorStore.subscribe((state, previous) => {
    if (stopped || applyingRemote) return;
    if (state.document === previous.document) return;
    if (!synchronized) {
      pendingDocument = state.document;
      return;
    }
    writeDocument(doc, state.document, 'local');
  });

  return {
    stop() {
      stopped = true;
      unsubscribe();
      socket.close();
      doc.destroy();
    },
    announce(presence) {
      Object.assign(self, presence);
      send(MESSAGE_PRESENCE, new TextEncoder().encode(JSON.stringify(self)));
    },
    peers() {
      return [...others.values()];
    },
  };
}
