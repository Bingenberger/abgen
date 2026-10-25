import * as Y from 'yjs';
import type { Item, Page, WorksheetDocument } from '@abgen/model';
import { useEditorStore } from './editorStore.js';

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

/** Dokument in das Yjs-Dokument schreiben (nur geänderte Felder). */
export function writeDocument(doc: Y.Doc, document_: WorksheetDocument, origin: unknown): void {
  const items = doc.getMap<string>('items');
  const order = doc.getMap<string>('order');
  const meta = doc.getMap<string>('meta');

  doc.transact(() => {
    const seen = new Set<string>();
    for (const page of document_.pages) {
      for (const item of page.items) {
        seen.add(item.id);
        const json = JSON.stringify(item);
        if (items.get(item.id) !== json) items.set(item.id, json);
      }
      const ids = JSON.stringify(page.items.map((item) => item.id));
      if (order.get(page.id) !== ids) order.set(page.id, ids);
    }
    for (const key of [...items.keys()]) {
      if (!seen.has(key)) items.delete(key);
    }

    // Alles, was nicht Feld ist: Seiten (ohne Felder), Einrichtung, Stile …
    const rest = {
      ...document_,
      pages: document_.pages.map((page) => ({ ...page, items: [] })),
    };
    const json = JSON.stringify(rest);
    if (meta.get('document') !== json) meta.set('document', json);
  }, origin);
}

/** Dokument aus dem Yjs-Dokument zusammensetzen. */
export function readDocument(doc: Y.Doc): WorksheetDocument | null {
  const meta = doc.getMap<string>('meta');
  const raw = meta.get('document');
  if (!raw) return null;

  const base = JSON.parse(raw) as WorksheetDocument;
  const items = doc.getMap<string>('items');
  const order = doc.getMap<string>('order');

  const pages: Page[] = base.pages.map((page) => {
    const ids = order.get(page.id);
    const list: string[] = ids ? (JSON.parse(ids) as string[]) : [];
    return {
      ...page,
      items: list
        .map((id) => items.get(id))
        .filter((entry): entry is string => typeof entry === 'string')
        .map((entry) => JSON.parse(entry) as Item),
    };
  });

  return { ...base, pages };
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

  let applyingRemote = false;
  let stopped = false;

  const send = (type: number, payload: Uint8Array) => {
    if (socket.readyState === WebSocket.OPEN) socket.send(frame(type, payload));
  };

  socket.addEventListener('open', () => {
    options.onStatus?.('verbunden');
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
  writeDocument(doc, useEditorStore.getState().document, 'local');
  const unsubscribe = useEditorStore.subscribe((state, previous) => {
    if (stopped || applyingRemote) return;
    if (state.document === previous.document) return;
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
