import { initialAccount } from './testing/fixtures.js';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { FastifyInstance } from 'fastify';
import * as Y from 'yjs';
import {
  createDocument,
  CURRENT_SCHEMA_VERSION,
  emptyRichText,
  parseDocument,
  writeCollaborativeDocument,
  type WorksheetDocument,
} from '@abgen/model';
import { buildApp } from './app.js';
import { loadConfig } from './config.js';
import { createMemoryStorage, type Storage } from './repositories/index.js';
import { SESSION_COOKIE } from './auth/session.js';
import { snapshotBody } from './platform/collab-state.js';

const config = loadConfig({ NODE_ENV: 'test', LOG_LEVEL: 'fatal', STORAGE: 'memory' });

let app: FastifyInstance;
let storage: Storage;
let cookie: string;
let ownerId: string;

/** Gespeichertes Dokument im alten Format: Lineatur mit Text (Schemaversion 1). */
function versionOne(): WorksheetDocument {
  const document = structuredClone(createDocument({ seed: 3, now: new Date(0) })) as unknown as {
    schemaVersion: number;
    pages: { items: unknown[] }[];
  };
  document.schemaVersion = 1;
  document.pages[0]!.items = [
    {
      id: 'l1',
      type: 'linedText',
      x: 0,
      y: 20,
      width: 170,
      height: 48,
      rotation: 0,
      locked: false,
      grade: 1,
      lineHeightPercent: 100,
      ratio: '1:2:1',
      highlightMainRow: false,
      content: emptyRichText('Mama'),
      effects: [],
    },
  ];
  return document as unknown as WorksheetDocument;
}

const get = (url: string) =>
  app.inject({
    headers: { 'X-Abgen-Request': '1' },
    method: 'GET',
    url,
    cookies: { [SESSION_COOKIE]: cookie },
  });

beforeEach(async () => {
  storage = createMemoryStorage();
  app = await buildApp({ config, storage });
  const registered = await initialAccount(app, storage, {
    email: 'a@b.example',
    password: 'Arbeitsblatt-2026',
    displayName: 'A',
  });
  cookie = registered.cookies.find((entry) => entry.name === SESSION_COOKIE)!.value;
  ownerId = (await storage.users.findUserByEmail('a@b.example'))!.id;
});

afterEach(async () => {
  await app.close();
  await storage.close();
});

describe('Gespeicherte Dokumente im alten Format', () => {
  it('liefert gespeicherte Version-1-Dokumente in der aktuellen Version aus', async () => {
    const record = await storage.documents.create(ownerId, versionOne());
    const response = await get(`/api/documents/${record.id}`);
    expect(response.statusCode).toBe(200);
    const { document } = response.json() as { document: WorksheetDocument };
    expect(document.schemaVersion).toBe(CURRENT_SCHEMA_VERSION);
    expect(document.pages[0]!.items.map((item) => item.id)).toEqual(['l1', 'l1-text']);
  });

  it('hebt auch alte Revisionen an', async () => {
    const record = await storage.documents.create(ownerId, versionOne());
    const response = await get(`/api/documents/${record.id}/revisions/1`);
    expect(response.statusCode).toBe(200);
    const body = response.json() as { document: WorksheetDocument };
    expect(body.document.schemaVersion).toBe(CURRENT_SCHEMA_VERSION);
  });

  it('hebt einen gemeinsamen Bearbeitungsstand im alten Format an', () => {
    const doc = new Y.Doc();
    writeCollaborativeDocument(doc, versionOne());
    const body = snapshotBody(Y.encodeStateAsUpdate(doc));
    expect(body?.schemaVersion).toBe(CURRENT_SCHEMA_VERSION);
    expect(body?.pages[0]!.items.some((item) => item.id === 'l1-text')).toBe(true);
  });
});

describe('Gespeicherte Dokumente der Version 2 mit digitalen Feldern', () => {
  function versionTwo(): WorksheetDocument {
    const document = structuredClone(createDocument({ seed: 5, now: new Date(0) })) as unknown as {
      schemaVersion: number;
      groups: Record<string, unknown>;
      pages: { items: unknown[] }[];
    };
    document.schemaVersion = 2;
    const base = { x: 0, y: 10, width: 60, height: 10, rotation: 0, locked: false };
    document.pages[0]!.items = [
      {
        ...base,
        id: 'a1',
        type: 'audio',
        speechText: 'Lies vor.',
        lang: 'de',
        invisible: false,
        groupId: 'g1',
      },
      {
        ...base,
        id: 'k1',
        type: 'link',
        url: 'https://example.org',
        label: 'Video',
        security: 'open',
        groupId: 'g1',
      },
      { ...base, id: 'a2', type: 'audio', speechText: 'leise', lang: 'de', invisible: true },
    ];
    document.groups = { g1: { id: 'g1', memberIds: ['a1', 'k1'] } };
    return document as unknown as WorksheetDocument;
  }

  it('liefert sie gültig in der aktuellen Version mit dem gedruckten Inhalt als Text', async () => {
    const record = await storage.documents.create(ownerId, versionTwo());
    const response = await get(`/api/documents/${record.id}`);
    expect(response.statusCode).toBe(200);
    const { document } = response.json() as { document: WorksheetDocument };
    expect(document.schemaVersion).toBe(CURRENT_SCHEMA_VERSION);
    expect(() => parseDocument(document)).not.toThrow();
    expect(document.pages[0]!.items.map((item) => [item.id, item.type])).toEqual([
      ['a1', 'text'],
      ['k1', 'text'],
    ]);
  });
});
