// @vitest-environment node
import { createDocument, FOLDER_MESSAGES } from '@abgen/model';
import { describe, expect, it } from 'vitest';
import { NOT_AVAILABLE } from './localApi.js';
import { freshApi } from './testing.js';

const sheet = (title: string) => createDocument({ title });

describe('Ordner im Browser', () => {
  it('legt an, benennt um, verschiebt und zählt Blätter', async () => {
    const { api } = freshApi();
    const deutsch = (await api.createFolder('Deutsch', null)).folder;
    const lesen = (await api.createFolder(' Lesen ', deutsch.id)).folder;
    expect(lesen).toMatchObject({ name: 'Lesen', parentId: deutsch.id, documentCount: 0 });
    const { id } = await api.createDocument(sheet('Herbst'));
    await api.moveDocument(id, lesen.id);

    const renamed = await api.updateFolder(lesen.id, { name: 'Lesen 2' });
    expect(renamed.folder).toMatchObject({ name: 'Lesen 2', documentCount: 1 });
    const { folders } = await api.listFolders();
    expect(folders.find((folder) => folder.id === lesen.id)?.documentCount).toBe(1);
    expect(folders.find((folder) => folder.id === deutsch.id)?.documentCount).toBe(0);
  });

  it('prüft Tiefe und Doppel wie der Server', async () => {
    const { api } = freshApi();
    const a = (await api.createFolder('A', null)).folder;
    const b = (await api.createFolder('B', a.id)).folder;
    const c = (await api.createFolder('C', b.id)).folder;
    await expect(api.createFolder('D', c.id)).rejects.toMatchObject({
      status: 400,
      message: FOLDER_MESSAGES.tooDeep,
    });
    await expect(api.createFolder('a', null)).rejects.toMatchObject({
      message: FOLDER_MESSAGES.duplicate,
    });
    await expect(api.updateFolder(a.id, { parentId: c.id })).rejects.toMatchObject({
      message: FOLDER_MESSAGES.cycle,
    });
    await expect(api.createFolder('X', 'unbekannt')).rejects.toMatchObject({ status: 404 });
  });

  it('löscht nur leere Ordner', async () => {
    const { api } = freshApi();
    const a = (await api.createFolder('A', null)).folder;
    const b = (await api.createFolder('B', a.id)).folder;
    const { id } = await api.createDocument(sheet('Herbst'));
    await api.moveDocument(id, b.id);
    for (const target of [a.id, b.id]) {
      await expect(api.deleteFolder(target)).rejects.toMatchObject({
        status: 409,
        message: FOLDER_MESSAGES.notEmpty,
      });
    }
    await api.moveDocument(id, null);
    await api.deleteFolder(b.id);
    await api.deleteFolder(a.id);
    expect((await api.listFolders()).folders).toEqual([]);
  });

  it('verschiebt nicht in unbekannte Ordner', async () => {
    const { api } = freshApi();
    const { id } = await api.createDocument(sheet('Herbst'));
    await expect(api.moveDocument(id, 'unbekannt')).rejects.toMatchObject({
      status: 404,
      message: FOLDER_MESSAGES.notFound,
    });
  });

  it('kennt keine Schulordner', async () => {
    const { api } = freshApi();
    await expect(api.schoolFolders()).rejects.toMatchObject({ message: NOT_AVAILABLE });
  });
});
