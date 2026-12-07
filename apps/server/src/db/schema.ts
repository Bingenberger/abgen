import {
  type AnyPgColumn,
  boolean,
  index,
  integer,
  jsonb,
  pgTable,
  primaryKey,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from 'drizzle-orm/pg-core';

/** Lehrkräfte-Konten (Anmeldung folgt in Phase 1.7). */
export const users = pgTable(
  'users',
  {
    id: uuid().primaryKey(),
    email: text().notNull(),
    passwordHash: text().notNull(),
    displayName: text().notNull(),
    /** `admin` betreut die Instanz und verwaltet Konten (Vorgabe V5). */
    role: text().notNull().default('teacher'),
    /** Nach dem Zurücksetzen muss das Passwort geändert werden. */
    mustChangePassword: boolean().notNull().default(false),
    /** Deaktivierte Konten können sich nicht anmelden. */
    active: boolean().notNull().default(true),
    createdAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [uniqueIndex('users_email_key').on(table.email)],
);

/** Sitzungen; im Cookie liegt nur der Token, in der Tabelle sein SHA-256. */
export const sessions = pgTable(
  'sessions',
  {
    version: text(),
    tokenHash: text().primaryKey(),
    userId: uuid()
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    createdAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
    expiresAt: timestamp({ withTimezone: true }).notNull(),
  },
  (table) => [index('sessions_user_idx').on(table.userId)],
);

/**
 * Ordner für Arbeitsblätter: eigene (`ownerId`) oder der Schulbibliothek (`ownerId` null).
 * `parentId` ohne ON DELETE: „nur leere Ordner löschen“ prüft der Server, und die Kaskade
 * beim Löschen eines Kontos bricht so nicht ab.
 */
export const folders = pgTable(
  'folders',
  {
    id: uuid().primaryKey(),
    ownerId: uuid().references(() => users.id, { onDelete: 'cascade' }),
    parentId: uuid().references((): AnyPgColumn => folders.id),
    name: text().notNull(),
    createdAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index('folders_owner_parent_idx').on(table.ownerId, table.parentId)],
);

/** Arbeitsblätter; `body` enthält das Dokument nach Anhang A. */
export const documents = pgTable(
  'documents',
  {
    id: uuid().primaryKey(),
    ownerId: uuid()
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    title: text().notNull(),
    output: text().notNull(),
    tags: text().array().notNull().default([]),
    /** Nummer der neuesten Revision in `document_revisions`. */
    revision: integer().notNull().default(1),
    /** In der Schulbibliothek sichtbar (Phase 8.4). */
    sharedWithSchool: boolean().notNull().default(false),
    /** Eigener Ordner; `null` = oberste Ebene. */
    folderId: uuid().references(() => folders.id, { onDelete: 'set null' }),
    /** Ordner in der Schulbibliothek; `null` = noch nicht einsortiert. */
    schoolFolderId: uuid().references(() => folders.id, { onDelete: 'set null' }),
    updatedAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
    createdAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
    body: jsonb().notNull(),
  },
  (table) => [
    index('documents_owner_idx').on(table.ownerId, table.updatedAt),
    index('documents_title_idx').on(table.title),
  ],
);

/** Revisionen für Autosave und Rücksprung (Phase 1.7). */
export const documentRevisions = pgTable(
  'document_revisions',
  {
    documentId: uuid()
      .notNull()
      .references(() => documents.id, { onDelete: 'cascade' }),
    revision: integer().notNull(),
    body: jsonb().notNull(),
    createdAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [primaryKey({ columns: [table.documentId, table.revision] })],
);

export const templates = pgTable(
  'templates',
  {
    id: uuid().primaryKey(),
    ownerId: uuid()
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    title: text().notNull(),
    output: text().notNull(),
    category: text().notNull(),
    /** `private` = nur die Lehrkraft, `school` = ganze Schule. */
    scope: text().notNull().default('private'),
    updatedAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
    body: jsonb().notNull(),
  },
  (table) => [index('templates_category_idx').on(table.category, table.scope)],
);

/** Lieblingsvorlagen je Konto; `templateId` darf eine Startvorlage sein (Phase 4.3). */
export const templateFavorites = pgTable(
  'template_favorites',
  {
    userId: uuid()
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    templateId: text().notNull(),
  },
  (table) => [primaryKey({ columns: [table.userId, table.templateId] })],
);

/** Einstellungen je Konto, bisher nur die Standardvorlage für „Neu“. */
export const userSettings = pgTable('user_settings', {
  userId: uuid()
    .primaryKey()
    .references(() => users.id, { onDelete: 'cascade' }),
  defaultTemplateId: text(),
});

/**
 * Freigabe-Links und kurzlebige Render-Token (Phase 4.1/4.4). Gespeichert wird
 * nur der SHA-256 des Tokens – wie bei den Sitzungen.
 */
export const shares = pgTable(
  'shares',
  {
    tokenHash: text().primaryKey(),
    documentId: uuid()
      .notNull()
      .references(() => documents.id, { onDelete: 'cascade' }),
    ownerId: uuid()
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    /** `link` = geteiltes Blatt, `render` = Auftrag an den PDF-Dienst. */
    kind: text().notNull().default('link'),
    createdAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
    expiresAt: timestamp({ withTimezone: true }),
  },
  (table) => [index('shares_document_idx').on(table.documentId)],
);

/** Asset-Metadaten; die Datei liegt unter ASSET_DIR/<hash>. */
export const assets = pgTable(
  'assets',
  {
    id: uuid().primaryKey(),
    kind: text().notNull(),
    mime: text().notNull(),
    hash: text().notNull(),
    meta: jsonb().notNull(),
    license: jsonb().notNull(),
    createdAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [uniqueIndex('assets_hash_key').on(table.hash)],
);

/** Persönliche Wörterbücher (Silben, Rechtschreibung, Wortsuch-Themen). */
export const userDictionaries = pgTable('user_dictionaries', {
  userId: uuid()
    .primaryKey()
    .references(() => users.id, { onDelete: 'cascade' }),
  syllables: jsonb().notNull().default({}),
  spelling: jsonb().notNull().default({}),
  wordsearchTopics: jsonb().notNull().default({}),
});

/**
 * Kurzcodes für digitale Blätter und Tafelbilder (Phase 7.5). Ein Code zeigt
 * auf ein Dokument; er ist kurz genug, um ihn an die Tafel zu schreiben.
 */
/**
 * Spielcodes und Abgaben des früheren digitalen Arbeitsblatts (Phase 7). Seit dem
 * Wegfall des Spielers nutzt kein Code sie mehr; die Tabellen bleiben bestehen,
 * damit keine gespeicherten Ergebnisse ungefragt gelöscht werden.
 */
export const playCodes = pgTable(
  'play_codes',
  {
    code: text().primaryKey(),
    documentId: uuid()
      .notNull()
      .references(() => documents.id, { onDelete: 'cascade' }),
    ownerId: uuid()
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    /** Abgaben der Kinder entgegennehmen (Phase 7.7). */
    collectResults: boolean().notNull().default(false),
    createdAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index('play_codes_document_idx').on(table.documentId)],
);

/** Ergebnisse digitaler Blätter, nur pseudonym (Phase 7). */
export const submissions = pgTable(
  'submissions',
  {
    id: uuid().primaryKey(),
    documentId: uuid()
      .notNull()
      .references(() => documents.id, { onDelete: 'cascade' }),
    documentRevision: integer().notNull(),
    pseudonymId: text().notNull(),
    answers: jsonb().notNull(),
    attempts: jsonb().notNull(),
    completed: boolean().notNull().default(false),
    completedAt: timestamp({ withTimezone: true }),
  },
  (table) => [index('submissions_document_idx').on(table.documentId, table.documentRevision)],
);
