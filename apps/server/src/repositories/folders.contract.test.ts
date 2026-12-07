/**
 * Ordner im Speicher: läuft immer gegen den Arbeitsspeicher und – mit `TEST_DATABASE_URL` –
 * auch gegen PostgreSQL (Datenbank wird migriert und vorher geleert).
 */
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Pool } from 'pg';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createDocument, newId } from '@abgen/model';
import { runMigrations } from '../db/migrate.js';
import { createMemoryStorage, createPostgresStorage, type Storage } from './index.js';

const databaseUrl = process.env.TEST_DATABASE_URL;

const factories: [string, () => Promise<Storage>, boolean][] = [
  ['Arbeitsspeicher', async () => createMemoryStorage(), true],
  [
    'PostgreSQL',
    async () => {
      await runMigrations(databaseUrl!);
      const pool = new Pool({ connectionString: databaseUrl });
      await pool.query('TRUNCATE users, folders CASCADE');
      await pool.end();
      return createPostgresStorage(databaseUrl!, mkdtempSync(join(tmpdir(), 'abgen-')));
    },
    Boolean(databaseUrl),
  ],
];

for (const [name, factory, enabled] of factories) {
  describe.runIf(enabled)(`Ordner im Speicher (${name})`, () => {
    let storage: Storage;
    let owner: string;
    let other: string;

    const user = async (email: string) =>
      (
        await storage.users.createUser({
          id: newId(),
          email,
          displayName: email,
          passwordHash: 'x',
          role: 'teacher',
          mustChangePassword: false,
          active: true,
        })
      ).id;

    const sheet = (ownerId: string, title = 'Blatt') =>
      storage.documents.create(ownerId, createDocument({ title }));

    beforeEach(async () => {
      storage = await factory();
      owner = await user(`a-${newId()}@schule.example`);
      other = await user(`b-${newId()}@schule.example`);
    });

    afterEach(async () => {
      await storage.close();
    });

    it('legt eigene und Schulordner getrennt an, benennt um und verschiebt', async () => {
      const deutsch = await storage.folders.create(owner, null, 'Deutsch');
      const lesen = await storage.folders.create(owner, deutsch.id, 'Lesen');
      const school = await storage.folders.create(null, null, 'Mathe');
      await storage.folders.create(other, null, 'Fremd');

      expect((await storage.folders.list(owner)).map((f) => f.name).sort()).toEqual([
        'Deutsch',
        'Lesen',
      ]);
      expect((await storage.folders.list(null)).map((f) => f.name)).toEqual(['Mathe']);
      expect(await storage.folders.get(school.id)).toMatchObject({ ownerId: null });

      const renamed = await storage.folders.update(lesen.id, { name: 'Lesen 2', parentId: null });
      expect(renamed).toMatchObject({ name: 'Lesen 2', parentId: null });
      expect(await storage.folders.update(newId(), { name: 'x' })).toBeNull();
    });

    it('verschiebt Blätter, ohne Datum und Fassung zu ändern', async () => {
      const folder = await storage.folders.create(owner, null, 'Deutsch');
      const created = await sheet(owner);
      expect(await storage.documents.moveToFolder(owner, created.id, folder.id)).toBe(true);
      expect(await storage.documents.moveToFolder(other, created.id, null)).toBe(false);
      const moved = await storage.documents.get(owner, created.id);
      expect(moved?.folderId).toBe(folder.id);
      expect(moved?.updatedAt.getTime()).toBe(created.updatedAt.getTime());
      expect(moved?.revision).toBe(1);
    });

    it('behält Ordner und Schulordner beim Speichern eines neuen Stands', async () => {
      const folder = await storage.folders.create(owner, null, 'Deutsch');
      const school = await storage.folders.create(null, null, 'Lesen');
      const created = await sheet(owner);
      await storage.documents.moveToFolder(owner, created.id, folder.id);
      await storage.documents.setSchoolShare(owner, created.id, true, school.id);
      await storage.documents.update(owner, created.id, createDocument({ title: 'Neu' }));
      const saved = await storage.documents.get(owner, created.id);
      expect(saved).toMatchObject({ folderId: folder.id, schoolFolderId: school.id, revision: 2 });
    });

    it('listet einen Ordner vollständig und die oberste Ebene getrennt', async () => {
      const folder = await storage.folders.create(owner, null, 'Viele');
      for (let index = 0; index < 120; index++) {
        const created = await sheet(owner, `Blatt ${index}`);
        await storage.documents.moveToFolder(owner, created.id, folder.id);
      }
      const loose = await sheet(owner, 'Oben');
      expect(await storage.documents.list(owner, { folderId: folder.id })).toHaveLength(120);
      const root = await storage.documents.list(owner, { folderId: null });
      expect(root.map((entry) => entry.id)).toEqual([loose.id]);
      expect(await storage.documents.list(owner)).toHaveLength(100);
      const search = await storage.documents.list(owner, { query: 'Blatt 11', folderId: null });
      expect(search.length).toBeGreaterThan(0);
    });

    it('zählt Blätter direkt im Ordner, Schulordner nur freigegebene', async () => {
      const folder = await storage.folders.create(owner, null, 'Deutsch');
      await storage.folders.create(owner, folder.id, 'Unter');
      const school = await storage.folders.create(null, null, 'Lesen');
      const first = await sheet(owner);
      const second = await sheet(owner);
      await storage.documents.moveToFolder(owner, first.id, folder.id);
      await storage.documents.moveToFolder(owner, second.id, folder.id);
      await storage.documents.setSchoolShare(owner, first.id, true, school.id);

      const own = await storage.folders.list(owner);
      expect(own.find((f) => f.id === folder.id)?.documentCount).toBe(2);
      expect(own.find((f) => f.name === 'Unter')?.documentCount).toBe(0);
      expect((await storage.folders.list(null))[0]?.documentCount).toBe(1);
    });

    it('gibt frei, sortiert ein und lässt die Betreuung herausnehmen', async () => {
      const school = await storage.folders.create(null, null, 'Lesen');
      const created = await sheet(owner);
      const unsorted = await sheet(owner, 'Unsortiert');
      expect(await storage.documents.setSchoolShare(other, created.id, true, school.id)).toBe(
        false,
      );
      expect(await storage.documents.setSchoolShare(owner, created.id, true, school.id)).toBe(true);
      await storage.documents.setSchoolShare(owner, unsorted.id, true, null);

      const inFolder = await storage.documents.schoolLibrary({ folderId: school.id });
      expect(inFolder.map((entry) => entry.id)).toEqual([created.id]);
      expect(inFolder[0]).toMatchObject({ ownerId: owner, schoolFolderId: school.id });
      const rest = await storage.documents.schoolLibrary({ folderId: null });
      expect(rest.map((entry) => entry.id)).toEqual([unsorted.id]);
      expect(await storage.folders.unsortedCount()).toBe(1);

      expect(await storage.documents.setSchoolShare(null, created.id, false)).toBe(true);
      const taken = await storage.documents.get(owner, created.id);
      expect(taken).toMatchObject({ sharedWithSchool: false, revision: 1 });
      expect(taken?.schoolFolderId ?? null).toBeNull();
    });

    it('löscht nur leere Ordner', async () => {
      const folder = await storage.folders.create(owner, null, 'Deutsch');
      const child = await storage.folders.create(owner, folder.id, 'Lesen');
      const created = await sheet(owner);
      await storage.documents.moveToFolder(owner, created.id, child.id);
      expect(await storage.folders.isEmpty(folder.id)).toBe(false);
      expect(await storage.folders.isEmpty(child.id)).toBe(false);
      await storage.documents.moveToFolder(owner, created.id, null);
      expect(await storage.folders.isEmpty(child.id)).toBe(true);
      expect(await storage.folders.remove(child.id)).toBe(true);
      expect(await storage.folders.isEmpty(folder.id)).toBe(true);
      expect(await storage.folders.remove(folder.id)).toBe(true);
      expect(await storage.folders.list(owner)).toEqual([]);
    });

    it('zählt einen Schulordner mit freigegebenem Blatt als nicht leer', async () => {
      const school = await storage.folders.create(null, null, 'Lesen');
      const created = await sheet(owner);
      await storage.documents.setSchoolShare(owner, created.id, true, school.id);
      expect(await storage.folders.isEmpty(school.id)).toBe(false);
    });

    it('stellt eine zurückgezogene Freigabe beim Umsortieren durch die Betreuung nicht wieder her', async () => {
      const school = await storage.folders.create(null, null, 'Lesen');
      const created = await sheet(owner);
      // Die Besitzerin hat zurückgezogen, bevor das Umsortieren der Betreuung ankommt.
      expect(await storage.documents.setSchoolShare(null, created.id, true, school.id)).toBe(false);
      expect((await storage.documents.get(owner, created.id))?.sharedWithSchool ?? false).toBe(
        false,
      );
    });
  });
}
