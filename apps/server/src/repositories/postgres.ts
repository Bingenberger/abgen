import { activeCollaboration, snapshotBody } from '../platform/collab-state.js';
import { storedDocument } from './upgrade.js';
import { credentialVersion } from '../platform/private.js';
import { databaseReady } from '../db/migrate.js';
import { and, desc, eq, ilike, isNull, lte, or, sql, type SQL } from 'drizzle-orm';
import { newId } from '@abgen/model';
import { pagePreviewSvg } from '@abgen/render';
import { createDatabase, type Database } from '../db/client.js';
import {
  assets as assetsTable,
  documentRevisions,
  documents,
  folders,
  sessions,
  shares,
  templateFavorites,
  templates,
  userDictionaries,
  users,
  userSettings,
} from '../db/schema.js';
import { createFileStore } from '../assets/store.js';
import type {
  AssetRecord,
  AssetRepository,
  DictionaryRepository,
  UserDictionary,
  DocumentRepository,
  DocumentRecord,
  DocumentSummary,
  FolderRecord,
  FolderRepository,
  ListOptions,
  RevisionSummary,
  ShareRecord,
  ShareRepository,
  Storage,
  TemplateRecord,
  TemplateRepository,
  TemplateScope,
  UserRecord,
  UserRepository,
} from './types.js';

function userRepository(db: Database): UserRepository {
  return {
    countUsers: async () => {
      const [row] = await db.select({ count: sql<number>`count(*)::int` }).from(users);
      return row?.count ?? 0;
    },

    listUsers: async () => {
      const rows = await db.select().from(users).orderBy(users.displayName);
      return rows.map(toUser);
    },

    updateUser: async (id, patch) => {
      const [row] = await db
        .update(users)
        .set({
          ...(patch.displayName !== undefined ? { displayName: patch.displayName } : {}),
          ...(patch.email !== undefined ? { email: patch.email.toLowerCase() } : {}),
          ...(patch.role !== undefined ? { role: patch.role } : {}),
          ...(patch.active !== undefined ? { active: patch.active } : {}),
        })
        .where(eq(users.id, id))
        .returning();
      return row ? toUser(row) : null;
    },

    setPassword: async (id, passwordHash, mustChangePassword) => {
      await db.update(users).set({ passwordHash, mustChangePassword }).where(eq(users.id, id));
    },

    deleteSessionsForUser: async (userId) => {
      await db.delete(sessions).where(eq(sessions.userId, userId));
    },

    findUserByEmail: async (email) => {
      const [row] = await db.select().from(users).where(eq(users.email, email.toLowerCase()));
      return row ? toUser(row) : null;
    },

    findUserById: async (id) => {
      const [row] = await db.select().from(users).where(eq(users.id, id));
      return row ? toUser(row) : null;
    },

    createUser: async (user) => {
      const [row] = await db
        .insert(users)
        .values({
          id: user.id,
          email: user.email.toLowerCase(),
          displayName: user.displayName,
          passwordHash: user.passwordHash,
          role: user.role,
          mustChangePassword: user.mustChangePassword,
          active: user.active,
        })
        .returning();
      return toUser(row!);
    },

    createSession: async (session) => {
      return db.transaction(async (tx) => {
        const [user] = await tx
          .select()
          .from(users)
          .where(eq(users.id, session.userId))
          .for('update');
        if (!user || !user.active || credentialVersion(toUser(user)) !== session.version)
          return false;
        await tx.insert(sessions).values({
          tokenHash: session.tokenHash,
          userId: session.userId,
          createdAt: session.createdAt,
          expiresAt: session.expiresAt,
          version: session.version,
        });
        return true;
      });
    },

    findSession: async (tokenHash) => {
      const [row] = await db.select().from(sessions).where(eq(sessions.tokenHash, tokenHash));
      return row
        ? {
            tokenHash: row.tokenHash,
            version: row.version ?? undefined,
            userId: row.userId,
            createdAt: row.createdAt,
            expiresAt: row.expiresAt,
          }
        : null;
    },

    deleteSession: async (tokenHash) => {
      await db.delete(sessions).where(eq(sessions.tokenHash, tokenHash));
    },

    deleteExpiredSessions: async (now) => {
      const removed = await db.delete(sessions).where(lte(sessions.expiresAt, now)).returning();
      return removed.length;
    },
  };
}

function toUser(row: typeof users.$inferSelect): UserRecord {
  return {
    id: row.id,
    email: row.email,
    displayName: row.displayName,
    passwordHash: row.passwordHash,
    role: row.role === 'admin' ? 'admin' : 'teacher',
    mustChangePassword: row.mustChangePassword,
    active: row.active,
    createdAt: row.createdAt,
  };
}

async function hydratedDocument(
  db: Database,
  row: typeof documents.$inferSelect,
): Promise<DocumentRecord> {
  const result = await db.$client.query<{ snapshot: Buffer }>(
    'SELECT snapshot FROM collab_state WHERE document_id=$1',
    [row.id],
  );
  const snapshot = result.rows[0]?.snapshot;
  const body = (snapshot ? snapshotBody(snapshot) : null) ?? storedDocument(row.body);
  return {
    id: row.id,
    ownerId: row.ownerId,
    title: body.meta.title,
    output: body.setup.output,
    tags: body.meta.tags,
    updatedAt: row.updatedAt,
    revision: row.revision,
    body,
    preview: pagePreviewSvg(body),
    sharedWithSchool: row.sharedWithSchool,
    folderId: row.folderId,
    schoolFolderId: row.schoolFolderId,
  };
}

/** Suche in Titel und Tags. */
function searchCondition(query: string): SQL {
  return or(
    ilike(documents.title, `%${query}%`),
    sql`exists (select 1 from unnest(${documents.tags}) tag where tag ilike ${`%${query}%`})`,
  )!;
}

/** Ordnerbedingung: nur ohne Suche; `null` = oberste Ebene bzw. nicht einsortiert. */
function folderCondition(
  column: typeof documents.folderId | typeof documents.schoolFolderId,
  options: ListOptions,
): SQL | undefined {
  if (options.folderId === undefined || options.query?.trim()) return undefined;
  return options.folderId === null ? isNull(column) : eq(column, options.folderId);
}

/** Ordneransicht (ohne Suche) zeigt alles, sonst gilt die Grenze. */
function listLimit(options: ListOptions): number {
  return options.folderId !== undefined && !options.query?.trim()
    ? 100_000
    : (options.limit ?? 100);
}

function folderRepository(db: Database): FolderRepository {
  const toFolder = (row: typeof folders.$inferSelect): FolderRecord => ({
    id: row.id,
    ownerId: row.ownerId,
    parentId: row.parentId,
    name: row.name,
    createdAt: row.createdAt,
  });
  return {
    list: async (ownerId) => {
      const count =
        ownerId === null
          ? sql<number>`(select count(*)::int from documents d where d.school_folder_id = "folders"."id" and d.shared_with_school)`
          : sql<number>`(select count(*)::int from documents d where d.folder_id = "folders"."id")`;
      const rows = await db
        .select({
          id: folders.id,
          parentId: folders.parentId,
          name: folders.name,
          documentCount: count,
        })
        .from(folders)
        .where(ownerId === null ? isNull(folders.ownerId) : eq(folders.ownerId, ownerId));
      return rows.map((row) => ({ ...row, documentCount: Number(row.documentCount) }));
    },
    get: async (id) => {
      const [row] = await db.select().from(folders).where(eq(folders.id, id));
      return row ? toFolder(row) : null;
    },
    create: async (ownerId, parentId, name) => {
      const [row] = await db
        .insert(folders)
        .values({ id: newId(), ownerId, parentId, name })
        .returning();
      return toFolder(row!);
    },
    update: async (id, patch) => {
      const values = {
        ...(patch.name !== undefined ? { name: patch.name } : {}),
        ...(patch.parentId !== undefined ? { parentId: patch.parentId } : {}),
      };
      if (Object.keys(values).length === 0) {
        const [row] = await db.select().from(folders).where(eq(folders.id, id));
        return row ? toFolder(row) : null;
      }
      const [row] = await db.update(folders).set(values).where(eq(folders.id, id)).returning();
      return row ? toFolder(row) : null;
    },
    isEmpty: async (id) => {
      const result = await db.$client.query<{ used: boolean }>(
        `SELECT exists(SELECT 1 FROM folders WHERE parent_id = $1)
             OR exists(SELECT 1 FROM documents WHERE folder_id = $1 OR school_folder_id = $1) AS used`,
        [id],
      );
      return !result.rows[0]?.used;
    },
    remove: async (id) => {
      const rows = await db.delete(folders).where(eq(folders.id, id)).returning({ id: folders.id });
      return rows.length > 0;
    },
    unsortedCount: async () => {
      const result = await db.$client.query<{ count: number }>(
        'SELECT count(*)::int AS count FROM documents WHERE shared_with_school AND school_folder_id IS NULL',
      );
      return Number(result.rows[0]?.count ?? 0);
    },
  };
}

function documentRepository(db: Database): DocumentRepository {
  const summarize = (row: typeof documents.$inferSelect): DocumentSummary => ({
    id: row.id,
    title: row.title,
    output: row.output,
    tags: row.tags,
    updatedAt: row.updatedAt,
    revision: row.revision,
    preview: pagePreviewSvg(storedDocument(row.body)),
    ...(row.sharedWithSchool ? { sharedWithSchool: true } : {}),
    folderId: row.folderId,
    schoolFolderId: row.schoolFolderId,
  });

  return {
    list: async (ownerId, options: ListOptions = {}) => {
      const query = options.query?.trim();
      const rows = await db
        .select()
        .from(documents)
        .where(
          and(
            eq(documents.ownerId, ownerId),
            query ? searchCondition(query) : undefined,
            folderCondition(documents.folderId, options),
          ),
        )
        .orderBy(desc(documents.updatedAt))
        .limit(listLimit(options));
      return rows.map(summarize);
    },

    get: async (ownerId, id) => {
      const [row] = await db
        .select()
        .from(documents)
        .where(and(eq(documents.id, id), eq(documents.ownerId, ownerId)));
      return row ? hydratedDocument(db, row) : null;
    },

    getAny: async (id) => {
      const [row] = await db.select().from(documents).where(eq(documents.id, id));
      return row ? hydratedDocument(db, row) : null;
    },

    create: async (ownerId, body) => {
      const id = newId();
      const [row] = await db
        .insert(documents)
        .values({
          id,
          ownerId,
          title: body.meta.title,
          output: body.setup.output,
          tags: body.meta.tags,
          revision: 1,
          body,
        })
        .returning();
      await db.insert(documentRevisions).values({ documentId: id, revision: 1, body });
      return { ...summarize(row!), ownerId, body };
    },

    update: async (ownerId, id, body) => {
      return db.transaction(async (tx) => {
        const [existing] = await tx
          .select({ revision: documents.revision })
          .from(documents)
          .where(and(eq(documents.id, id), eq(documents.ownerId, ownerId)))
          .for('update');
        if (!existing) return null;
        const revision = existing.revision + 1;
        const [row] = await tx
          .update(documents)
          .set({
            title: body.meta.title,
            output: body.setup.output,
            tags: body.meta.tags,
            revision,
            updatedAt: new Date(),
            body,
          })
          .where(eq(documents.id, id))
          .returning();
        if (!activeCollaboration.has(id))
          await tx.execute(sql`DELETE FROM collab_state WHERE document_id = ${id}`);
        await tx.insert(documentRevisions).values({ documentId: id, revision, body });
        return { ...summarize(row!), ownerId, body };
      });
    },

    moveToFolder: async (ownerId, id, folderId) => {
      const rows = await db
        .update(documents)
        .set({ folderId })
        .where(and(eq(documents.id, id), eq(documents.ownerId, ownerId)))
        .returning({ id: documents.id });
      return rows.length > 0;
    },

    setSchoolShare: async (ownerId, id, shared, schoolFolderId = null) => {
      const rows = await db
        .update(documents)
        .set({ sharedWithSchool: shared, schoolFolderId: shared ? schoolFolderId : null })
        .where(
          and(
            eq(documents.id, id),
            ownerId === null ? undefined : eq(documents.ownerId, ownerId),
            // Die Betreuung sortiert nur um, was noch freigegeben ist (kein Wiederfreigeben).
            ownerId === null && shared ? eq(documents.sharedWithSchool, true) : undefined,
          ),
        )
        .returning({ id: documents.id });
      return rows.length > 0;
    },

    schoolLibrary: async (options: ListOptions = {}) => {
      const query = options.query?.trim();
      const rows = await db
        .select({ document: documents, ownerName: users.displayName })
        .from(documents)
        .innerJoin(users, eq(users.id, documents.ownerId))
        .where(
          and(
            eq(documents.sharedWithSchool, true),
            query ? searchCondition(query) : undefined,
            folderCondition(documents.schoolFolderId, options),
          ),
        )
        .orderBy(desc(documents.updatedAt))
        .limit(listLimit(options));
      return rows.map((row) => ({
        ...summarize(row.document),
        sharedWithSchool: true,
        ownerId: row.document.ownerId,
        ownerName: row.ownerName,
      }));
    },

    remove: async (ownerId, id) => {
      const removed = await db
        .delete(documents)
        .where(and(eq(documents.id, id), eq(documents.ownerId, ownerId)))
        .returning({ id: documents.id });
      return removed.length > 0;
    },

    revisions: async (ownerId, id): Promise<RevisionSummary[]> => {
      const rows = await db
        .select({
          revision: documentRevisions.revision,
          createdAt: documentRevisions.createdAt,
          body: documentRevisions.body,
        })
        .from(documentRevisions)
        .innerJoin(documents, eq(documents.id, documentRevisions.documentId))
        .where(and(eq(documents.id, id), eq(documents.ownerId, ownerId)))
        .orderBy(desc(documentRevisions.revision));
      return rows.map((row) => ({
        revision: row.revision,
        createdAt: row.createdAt,
        title: storedDocument(row.body).meta.title,
      }));
    },

    revision: async (ownerId, id, revision) => {
      const [row] = await db
        .select({ body: documentRevisions.body })
        .from(documentRevisions)
        .innerJoin(documents, eq(documents.id, documentRevisions.documentId))
        .where(
          and(
            eq(documents.id, id),
            eq(documents.ownerId, ownerId),
            eq(documentRevisions.revision, revision),
          ),
        );
      return row ? storedDocument(row.body) : null;
    },
  };
}

function toAsset(row: typeof assetsTable.$inferSelect): AssetRecord {
  return {
    id: row.id,
    kind: row.kind as AssetRecord['kind'],
    mime: row.mime,
    hash: row.hash,
    meta: row.meta as AssetRecord['meta'],
    license: row.license as AssetRecord['license'],
    createdAt: row.createdAt,
  };
}

function assetRepository(db: Database): AssetRepository {
  return {
    create: async (asset) => {
      const [row] = await db
        .insert(assetsTable)
        .values({
          id: asset.id,
          kind: asset.kind,
          mime: asset.mime,
          hash: asset.hash,
          meta: asset.meta,
          license: asset.license,
        })
        .returning();
      return toAsset(row!);
    },
    findByHash: async (hash) => {
      const [row] = await db.select().from(assetsTable).where(eq(assetsTable.hash, hash));
      return row ? toAsset(row) : null;
    },
    get: async (id) => {
      const [row] = await db.select().from(assetsTable).where(eq(assetsTable.id, id));
      return row ? toAsset(row) : null;
    },
    list: async (limit = 100) => {
      const rows = await db
        .select()
        .from(assetsTable)
        .orderBy(desc(assetsTable.createdAt))
        .limit(limit);
      return rows.map(toAsset);
    },
  };
}

function dictionaryRepository(db: Database): DictionaryRepository {
  const empty: UserDictionary = { syllables: {}, spelling: [], wordsearchTopics: {} };
  return {
    get: async (userId) => {
      const [row] = await db
        .select()
        .from(userDictionaries)
        .where(eq(userDictionaries.userId, userId));
      if (!row) return empty;
      return {
        syllables: (row.syllables ?? {}) as Record<string, string>,
        spelling: (row.spelling ?? []) as string[],
        wordsearchTopics: (row.wordsearchTopics ?? {}) as Record<string, string[]>,
      };
    },
    save: async (userId, dictionary) => {
      await db
        .insert(userDictionaries)
        .values({
          userId,
          syllables: dictionary.syllables,
          spelling: dictionary.spelling,
          wordsearchTopics: dictionary.wordsearchTopics,
        })
        .onConflictDoUpdate({
          target: userDictionaries.userId,
          set: {
            syllables: dictionary.syllables,
            spelling: dictionary.spelling,
            wordsearchTopics: dictionary.wordsearchTopics,
          },
        });
      return dictionary;
    },
  };
}

function shareRepository(db: Database): ShareRepository {
  const toShare = (row: typeof shares.$inferSelect): ShareRecord => ({
    tokenHash: row.tokenHash,
    documentId: row.documentId,
    ownerId: row.ownerId,
    kind: row.kind === 'render' ? 'render' : 'link',
    createdAt: row.createdAt,
    expiresAt: row.expiresAt,
  });

  return {
    create: async (share) => {
      const [row] = await db
        .insert(shares)
        .values({
          tokenHash: share.tokenHash,
          documentId: share.documentId,
          ownerId: share.ownerId,
          kind: share.kind,
          expiresAt: share.expiresAt,
        })
        .returning();
      return toShare(row!);
    },

    find: async (tokenHash) => {
      const [row] = await db.select().from(shares).where(eq(shares.tokenHash, tokenHash));
      if (!row) return null;
      if (row.expiresAt && row.expiresAt <= new Date()) {
        await db.delete(shares).where(eq(shares.tokenHash, tokenHash));
        return null;
      }
      return toShare(row);
    },

    listForDocument: async (ownerId, documentId) => {
      const rows = await db
        .select()
        .from(shares)
        .where(
          and(
            eq(shares.ownerId, ownerId),
            eq(shares.documentId, documentId),
            eq(shares.kind, 'link'),
          ),
        )
        .orderBy(desc(shares.createdAt));
      return rows.map(toShare);
    },

    remove: async (ownerId, tokenHash) => {
      const rows = await db
        .delete(shares)
        .where(and(eq(shares.tokenHash, tokenHash), eq(shares.ownerId, ownerId)))
        .returning({ tokenHash: shares.tokenHash });
      return rows.length > 0;
    },

    deleteExpired: async (now) => {
      const rows = await db
        .delete(shares)
        .where(lte(shares.expiresAt, now))
        .returning({ tokenHash: shares.tokenHash });
      return rows.length;
    },
  };
}

function templateRepository(db: Database): TemplateRepository {
  const summarize = (row: typeof templates.$inferSelect) => ({
    id: row.id,
    ownerId: row.ownerId,
    title: row.title,
    output: row.output,
    category: row.category,
    scope: (row.scope === 'school' ? 'school' : 'private') as TemplateScope,
    updatedAt: row.updatedAt,
    preview: pagePreviewSvg(storedDocument(row.body)),
  });

  return {
    list: async (userId) => {
      const rows = await db
        .select()
        .from(templates)
        .where(or(eq(templates.ownerId, userId), eq(templates.scope, 'school')))
        .orderBy(templates.title);
      return rows.map(summarize);
    },

    get: async (userId, id) => {
      const [row] = await db
        .select()
        .from(templates)
        .where(
          and(
            eq(templates.id, id),
            or(eq(templates.ownerId, userId), eq(templates.scope, 'school')),
          ),
        );
      return row ? { ...summarize(row), body: storedDocument(row.body) } : null;
    },

    create: async (ownerId, input) => {
      const [row] = await db
        .insert(templates)
        .values({
          id: newId(),
          ownerId,
          title: input.title,
          output: input.body.setup.output,
          category: input.category,
          scope: input.scope,
          body: input.body,
        })
        .returning();
      return { ...summarize(row!), body: input.body } satisfies TemplateRecord;
    },

    update: async (ownerId, id, patch) => {
      const [row] = await db
        .update(templates)
        .set({ ...patch, updatedAt: new Date() })
        .where(and(eq(templates.id, id), eq(templates.ownerId, ownerId)))
        .returning();
      return row ? { ...summarize(row), body: storedDocument(row.body) } : null;
    },

    remove: async (ownerId, id) => {
      const rows = await db
        .delete(templates)
        .where(and(eq(templates.id, id), eq(templates.ownerId, ownerId)))
        .returning({ id: templates.id });
      if (rows.length > 0) {
        await db.delete(templateFavorites).where(eq(templateFavorites.templateId, id));
      }
      return rows.length > 0;
    },

    favorites: async (userId) => {
      const rows = await db
        .select({ templateId: templateFavorites.templateId })
        .from(templateFavorites)
        .where(eq(templateFavorites.userId, userId));
      return rows.map((row) => row.templateId);
    },

    setFavorite: async (userId, id, favorite) => {
      if (favorite) {
        await db.insert(templateFavorites).values({ userId, templateId: id }).onConflictDoNothing();
      } else {
        await db
          .delete(templateFavorites)
          .where(and(eq(templateFavorites.userId, userId), eq(templateFavorites.templateId, id)));
      }
    },

    defaultTemplate: async (userId) => {
      const [row] = await db
        .select({ id: userSettings.defaultTemplateId })
        .from(userSettings)
        .where(eq(userSettings.userId, userId));
      return row?.id ?? null;
    },

    setDefaultTemplate: async (userId, id) => {
      await db
        .insert(userSettings)
        .values({ userId, defaultTemplateId: id })
        .onConflictDoUpdate({
          target: userSettings.userId,
          set: { defaultTemplateId: id },
        });
    },
  };
}

/** Speicher auf PostgreSQL (Betrieb). */
export function createPostgresStorage(databaseUrl: string, assetDir: string): Storage {
  const { db, pool } = createDatabase(databaseUrl);
  return {
    ready: () => databaseReady(pool),
    collab: {
      load: async (id) => {
        const result = await pool.query<{ snapshot: Buffer }>(
          'SELECT snapshot FROM collab_state WHERE document_id=$1',
          [id],
        );
        return result.rows[0]?.snapshot ?? null;
      },
      save: async (id, snapshot) => {
        if (snapshot.byteLength > 4 * 1024 * 1024)
          throw new Error('Collaboration snapshot too large');
        await pool.query(
          'INSERT INTO collab_state(document_id,snapshot) VALUES($1,$2) ON CONFLICT(document_id) DO UPDATE SET snapshot=EXCLUDED.snapshot,updated_at=now()',
          [id, Buffer.from(snapshot)],
        );
      },
    },
    users: userRepository(db),
    documents: documentRepository(db),
    folders: folderRepository(db),
    shares: shareRepository(db),
    templates: templateRepository(db),
    assets: assetRepository(db),
    dictionaries: dictionaryRepository(db),
    files: createFileStore(assetDir),
    ping: async () => {
      try {
        await db.execute(sql`select 1`);
        return true;
      } catch {
        return false;
      }
    },
    close: async () => {
      await pool.end();
    },
  };
}
