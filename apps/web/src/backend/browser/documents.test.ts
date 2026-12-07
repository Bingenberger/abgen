// @vitest-environment node
import { createDocument } from '@abgen/model';
import { describe, expect, it, vi } from 'vitest';
import { ApiError } from '../../api/types.js';
import { freshApi } from './testing.js';
import { openDatabase, STORAGE_BLOCKED } from './db.js';

const sheet = (title: string) => createDocument({ title });

describe('Blätter im Browser', () => {
  it('legt ein Blatt an und listet es mit Vorschau', async () => {
    const { api } = freshApi();
    const created = await api.createDocument(sheet('Herbst'));
    expect(created.revision).toBe(1);
    const { documents } = await api.listDocuments();
    expect(documents).toHaveLength(1);
    expect(documents[0]).toMatchObject({ id: created.id, title: 'Herbst', revision: 1 });
    expect(documents[0]!.preview.startsWith('<svg')).toBe(true);
  });

  it('erhöht beim Speichern die Fassung und liefert den neuen Stand', async () => {
    const { api } = freshApi();
    const { id } = await api.createDocument(sheet('Herbst'));
    const loaded = await api.getDocument(id);
    const saved = await api.saveDocument(id, {
      ...loaded.document,
      meta: { ...loaded.document.meta, title: 'Herbstwald' },
    });
    expect(saved.revision).toBe(2);
    expect((await api.getDocument(id)).document.meta.title).toBe('Herbstwald');
  });

  it('sucht nach Titel und Schlagwort, neueste zuerst', async () => {
    // Je Blatt eine andere Uhrzeit: In derselben Millisekunde wäre „neueste“ nicht eindeutig.
    vi.useFakeTimers({ toFake: ['Date'] });
    try {
      const { api } = freshApi();
      vi.setSystemTime(new Date('2026-12-04T08:00:00Z'));
      await api.createDocument(sheet('Winter'));
      vi.setSystemTime(new Date('2026-12-04T08:01:00Z'));
      await api.createDocument({
        ...sheet('Laub'),
        meta: { ...sheet('Laub').meta, tags: ['Herbst'] },
      });
      vi.setSystemTime(new Date('2026-12-04T08:02:00Z'));
      await api.createDocument(sheet('Herbst'));
      const titles = (await api.listDocuments('herbst')).documents.map((entry) => entry.title);
      expect(titles).toEqual(['Herbst', 'Laub']);
    } finally {
      vi.useRealTimers();
    }
  });

  it('kopiert und löscht', async () => {
    const { api } = freshApi();
    const { id } = await api.createDocument(sheet('Herbst'));
    const copy = await api.copyDocument(id);
    expect(copy.title).toBe('Herbst (Kopie)');
    await api.deleteDocument(id);
    await expect(api.getDocument(id)).rejects.toMatchObject({ status: 404 });
    expect((await api.listDocuments()).documents.map((entry) => entry.title)).toEqual([
      'Herbst (Kopie)',
    ]);
  });

  it('lehnt ein ungültiges Blatt mit Problemliste ab', async () => {
    const { api } = freshApi();
    const error = await api
      .createDocument({ ...sheet('Kaputt'), pages: 'nein' } as never)
      .catch((cause: unknown) => cause);
    expect(error).toBeInstanceOf(ApiError);
    expect(error).toMatchObject({ status: 400 });
    expect((error as ApiError).problems?.length).toBeGreaterThan(0);
  });

  it('der zuletzt gespeicherte Stand gewinnt vollständig (zwei Tabs)', async () => {
    const { api } = freshApi();
    const { id } = await api.createDocument(sheet('Start'));
    const base = (await api.getDocument(id)).document;
    const tabA = { ...base, meta: { ...base.meta, title: 'Tab A', tags: ['a'] } };
    const tabB = { ...base, meta: { ...base.meta, title: 'Tab B', tags: [] } };
    await Promise.all([api.saveDocument(id, tabA), api.saveDocument(id, tabB)]);
    const stored = await api.getDocument(id);
    const listed = (await api.listDocuments()).documents[0]!;
    expect(stored.document.meta.title).toBe('Tab B');
    expect(stored.document.meta.tags).toEqual([]);
    expect(listed.title).toBe('Tab B');
    expect(stored.revision).toBe(3);
  });

  it('meldet einen vollen Speicher verständlich', async () => {
    const { api } = freshApi();
    const { id } = await api.createDocument(sheet('Herbst'));
    const document = (await api.getDocument(id)).document;
    const put = vi.spyOn(IDBObjectStore.prototype, 'put').mockImplementation(() => {
      throw new DOMException('voll', 'QuotaExceededError');
    });
    try {
      await expect(api.saveDocument(id, document)).rejects.toMatchObject({
        status: 507,
        message: 'Der Speicher des Browsers ist voll. Sichere deine Blätter und lösche alte.',
      });
    } finally {
      put.mockRestore();
    }
    expect((await api.getDocument(id)).revision).toBe(1);
  });

  it('kennt nur ein lokales Konto und keine Server-Funktionen', async () => {
    const { api } = freshApi();
    expect(await api.authState()).toEqual({ needsFirstAccount: false, registrationOpen: false });
    expect((await api.me()).user).toMatchObject({ id: 'lokal', role: 'teacher' });
    await expect(api.shares('x')).rejects.toMatchObject({
      status: 501,
      message: 'In der HTML-Fassung nicht verfügbar.',
    });
  });

  it('verschiebt ohne Datum und Fassung zu ändern und behält den Ordner beim Speichern', async () => {
    const { api } = freshApi();
    const folder = (await api.createFolder('Deutsch', null)).folder;
    const { id, updatedAt } = await api.createDocument(sheet('Herbst'));
    await new Promise((resolve) => setTimeout(resolve, 5));
    await api.moveDocument(id, folder.id);
    const moved = (await api.listDocuments(undefined, folder.id)).documents[0]!;
    expect(moved).toMatchObject({ id, folderId: folder.id, revision: 1, updatedAt });

    const loaded = await api.getDocument(id);
    await api.saveDocument(id, {
      ...loaded.document,
      meta: { ...loaded.document.meta, title: 'X' },
    });
    const saved = (await api.listDocuments(undefined, folder.id)).documents[0]!;
    expect(saved).toMatchObject({ id, folderId: folder.id, revision: 2 });
  });

  it('listet die oberste Ebene getrennt, sucht aber in allen Ordnern', async () => {
    const { api } = freshApi();
    const folder = (await api.createFolder('Deutsch', null)).folder;
    const inside = await api.createDocument(sheet('Silben'));
    const outside = await api.createDocument(sheet('Silbenrätsel'));
    await api.moveDocument(inside.id, folder.id);
    const ids = async (query?: string, folderId?: string | null) =>
      (await api.listDocuments(query, folderId)).documents.map((entry) => entry.id).sort();
    expect(await ids(undefined, null)).toEqual([outside.id]);
    expect(await ids(undefined, folder.id)).toEqual([inside.id]);
    expect(await ids('silben', folder.id)).toEqual([inside.id, outside.id].sort());
  });

  it('übernimmt Blätter aus einer Datenbank ohne Ordner (Version 1) und legt sie oben ab', async () => {
    const { api: before, open } = freshApi();
    const { id } = await before.createDocument(sheet('Alt'));
    const db = await open();
    const stored = await new Promise<Record<string, unknown>[]>((resolve) => {
      const request = db.transaction('documents').objectStore('documents').getAll();
      request.onsuccess = () => resolve(request.result as Record<string, unknown>[]);
    });
    // Neue Datenbank im Stand vor den Ordnern: Version 1, Blätter ohne `folderId`.
    const name = `abgen-upgrade-${Math.random().toString(36).slice(2)}`;
    await new Promise<void>((resolve) => {
      const request = indexedDB.open(name, 1);
      request.onupgradeneeded = () => {
        const upgrade = request.result;
        const documents = upgrade.createObjectStore('documents', { keyPath: 'id' });
        for (const entry of stored) {
          const old = { ...entry };
          delete old.folderId;
          documents.put(old);
        }
        upgrade.createObjectStore('assets', { keyPath: 'hash' });
        upgrade.createObjectStore('templates', { keyPath: 'id' });
        upgrade.createObjectStore('settings');
      };
      request.onsuccess = () => {
        request.result.close();
        resolve();
      };
    });

    const { api: after } = freshApi(name);
    const root = (await after.listDocuments(undefined, null)).documents;
    expect(root.map((entry) => entry.id)).toEqual([id]);
    expect((await after.listFolders()).folders).toEqual([]);
  });

  it('meldet verständlich, wenn ein anderer Tab das Upgrade blockiert', async () => {
    const name = `abgen-blockiert-${Math.random().toString(36).slice(2)}`;
    const old = await new Promise<IDBDatabase>((resolve) => {
      const request = indexedDB.open(name, 1);
      request.onsuccess = () => resolve(request.result);
    });
    // Der alte Tab reagiert nicht auf `versionchange` und hält die Verbindung offen.
    await expect(openDatabase(name)).rejects.toMatchObject({ message: STORAGE_BLOCKED });
    old.close();
  });

  it('gibt die eigene Verbindung für ein späteres Upgrade frei', async () => {
    const name = `abgen-frei-${Math.random().toString(36).slice(2)}`;
    await openDatabase(name);
    const newer = await new Promise<IDBDatabase>((resolve, reject) => {
      const request = indexedDB.open(name, 99);
      request.onsuccess = () => resolve(request.result);
      request.onblocked = () => reject(new Error('blockiert'));
    });
    expect(newer.version).toBe(99);
    newer.close();
  });
});
