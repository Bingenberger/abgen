/**
 * Sicherung aller Blätter der HTML-Fassung: eine ZIP-Datei mit je einer `.ablatt` pro Blatt
 * und Vorlage, dazu Wörterbuch und Einstellungen. Einlesen fügt hinzu und überschreibt nie.
 */
import { importedDocument, newId } from '@abgen/model';
import { strToU8, unzipSync, zipSync } from 'fflate';
import type { UserDictionary } from '../../api/types.js';
import type { BackupAccess, BackupDue } from '../types.js';
import type { AssetStore } from './assets.js';
import { readSetting, result, transact, writeSetting, type OpenDatabase } from './db.js';
import { EMPTY_DICTIONARY, type dictionaryStore } from './dictionary.js';
import type { DocumentRecord, documentStore } from './documents.js';
import { packDocument, unpackDocument } from './exchange.js';
import type { TemplateRecord, templateStore } from './templates.js';

const MARKER = 'abgen-sicherung.json';
const SETTINGS = 'einstellungen.json';
const NOT_A_BACKUP = 'Das ist keine abgen-Sicherung.';
/** Nach so vielen Tagen mit Änderungen erinnert die Übersicht ans Sichern. */
export const BACKUP_REMINDER_DAYS = 14;

interface BackupSettings {
  dictionary: UserDictionary;
  favorites: string[];
  defaultTemplateId: string | null;
  templates: {
    file: string;
    id: string;
    title: string;
    category: string;
    scope: 'private' | 'school';
  }[];
}

const json = (value: unknown) => strToU8(JSON.stringify(value, null, 2));

export function backupAccess(deps: {
  open: OpenDatabase;
  assets: AssetStore;
  documents: ReturnType<typeof documentStore>;
  templates: ReturnType<typeof templateStore>;
  dictionary: ReturnType<typeof dictionaryStore>;
  authorId: string;
}): BackupAccess {
  const { open, assets, documents, templates, dictionary, authorId } = deps;

  return {
    async write(now = new Date()) {
      const { sheets, own, favorites, defaultTemplateId } = await transact(
        open,
        ['documents', 'templates', 'settings'],
        'readonly',
        async (transaction) => ({
          sheets: (await result(transaction.objectStore('documents').getAll())) as DocumentRecord[],
          own: (await result(transaction.objectStore('templates').getAll())) as TemplateRecord[],
          favorites: await readSetting<string[]>(transaction, 'favorites', []),
          defaultTemplateId: await readSetting<string | null>(
            transaction,
            'defaultTemplateId',
            null,
          ),
        }),
      );
      const files: Record<string, Uint8Array> = {
        [MARKER]: json({ format: 'abgen-sicherung', version: 1, createdAt: now.toISOString() }),
      };
      for (const sheet of sheets) {
        files[`blaetter/${sheet.id}.ablatt`] = await packDocument(assets, sheet.title, sheet.body);
      }
      const settings: BackupSettings = {
        dictionary: await dictionary.get(),
        favorites,
        defaultTemplateId,
        templates: [],
      };
      for (const template of own) {
        const file = `vorlagen/${template.id}.ablatt`;
        files[file] = await packDocument(assets, template.title, template.body);
        settings.templates.push({
          file,
          id: template.id,
          title: template.title,
          category: template.category,
          scope: template.scope,
        });
      }
      files[SETTINGS] = json(settings);
      const blob = new Blob([zipSync(files, { level: 6 }) as Uint8Array<ArrayBuffer>], {
        type: 'application/zip',
      });
      await transact(open, ['settings'], 'readwrite', async (transaction) => {
        writeSetting(transaction, 'lastBackupAt', now.toISOString());
        writeSetting(transaction, 'changedSinceBackup', false);
      });
      return { blob, fileName: `abgen-sicherung-${now.toISOString().slice(0, 10)}.zip` };
    },

    async read(file) {
      let entries: Record<string, Uint8Array>;
      try {
        entries = unzipSync(new Uint8Array(await file.arrayBuffer()));
      } catch {
        throw new Error(NOT_A_BACKUP);
      }
      if (!entries[MARKER]) throw new Error(NOT_A_BACKUP);
      let settings: BackupSettings | null = null;
      try {
        settings = JSON.parse(new TextDecoder().decode(entries[SETTINGS])) as BackupSettings;
      } catch {
        settings = null;
      }

      let documentCount = 0;
      let templateCount = 0;
      let skipped = 0;
      for (const [name, data] of Object.entries(entries)) {
        if (!name.startsWith('blaetter/') || !name.endsWith('.ablatt')) continue;
        try {
          await documents.create(importedDocument(await unpackDocument(assets, data), authorId));
          documentCount++;
        } catch {
          skipped++;
        }
      }

      const newIds = new Map<string, string>();
      for (const info of settings?.templates ?? []) {
        const data = entries[info.file];
        try {
          if (!data) throw new Error('fehlt');
          const body = await unpackDocument(assets, data);
          const saved = await templates.save({
            title: info.title,
            category: info.category,
            scope: info.scope,
            document: { ...body, id: newId() },
          });
          newIds.set(info.id, saved.id);
          templateCount++;
        } catch {
          skipped++;
        }
      }

      if (settings) {
        const incoming = { ...EMPTY_DICTIONARY, ...settings.dictionary };
        const current = await dictionary.get();
        await dictionary.save({
          // Vorhandenes gewinnt: Einlesen überschreibt nichts.
          syllables: { ...incoming.syllables, ...current.syllables },
          spelling: [...current.spelling, ...incoming.spelling],
          wordsearchTopics: { ...incoming.wordsearchTopics, ...current.wordsearchTopics },
        });
        const mapped = (id: string) => newIds.get(id) ?? id;
        await transact(open, ['settings'], 'readwrite', async (transaction) => {
          const favorites = await readSetting<string[]>(transaction, 'favorites', []);
          writeSetting(transaction, 'favorites', [
            ...new Set([...favorites, ...(settings.favorites ?? []).map(mapped)]),
          ]);
          const current = await readSetting<string | null>(transaction, 'defaultTemplateId', null);
          if (!current && settings.defaultTemplateId) {
            writeSetting(transaction, 'defaultTemplateId', mapped(settings.defaultTemplateId));
          }
        });
      }
      return { documents: documentCount, templates: templateCount, skipped };
    },

    due: (now = new Date()) =>
      transact(open, ['settings'], 'readonly', async (transaction): Promise<BackupDue> => {
        const changed = await readSetting<boolean>(transaction, 'changedSinceBackup', false);
        if (!changed) return false;
        const last = await readSetting<string | null>(transaction, 'lastBackupAt', null);
        if (!last) return 'never';
        return now.getTime() - new Date(last).getTime() > BACKUP_REMINDER_DAYS * 24 * 60 * 60 * 1000
          ? 'stale'
          : false;
      }),
  };
}
