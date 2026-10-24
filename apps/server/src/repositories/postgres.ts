import { and, desc, eq, ilike, lte, or, sql } from 'drizzle-orm';
import { newId, type WorksheetDocument } from '@abgen/model';
import { pagePreviewSvg } from '@abgen/render';
import { createDatabase, type Database } from '../db/client.js';
import {
  assets as assetsTable,
  documentRevisions,
  documents,
  sessions,
  userDictionaries,
  users,
} from '../db/schema.js';
import { createFileStore } from '../assets/store.js';
import type {
  AssetRecord,
  AssetRepository,
  DictionaryRepository,
  UserDictionary,
  DocumentRepository,
  DocumentSummary,
  ListOptions,
  RevisionSummary,
  Storage,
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
      await db.insert(sessions).values({
        tokenHash: session.tokenHash,
        userId: session.userId,
        createdAt: session.createdAt,
        expiresAt: session.expiresAt,
      });
    },

    findSession: async (tokenHash) => {
      const [row] = await db.select().from(sessions).where(eq(sessions.tokenHash, tokenHash));
      return row
        ? {
            tokenHash: row.tokenHash,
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

function documentRepository(db: Database): DocumentRepository {
  const summarize = (row: typeof documents.$inferSelect): DocumentSummary => ({
    id: row.id,
    title: row.title,
    output: row.output,
    tags: row.tags,
    updatedAt: row.updatedAt,
    revision: row.revision,
    preview: pagePreviewSvg(row.body as WorksheetDocument),
  });

  return {
    list: async (ownerId, options: ListOptions = {}) => {
      const query = options.query?.trim();
      const rows = await db
        .select()
        .from(documents)
        .where(
          query
            ? and(
                eq(documents.ownerId, ownerId),
                or(
                  ilike(documents.title, `%${query}%`),
                  sql`exists (select 1 from unnest(${documents.tags}) tag where tag ilike ${`%${query}%`})`,
                ),
              )
            : eq(documents.ownerId, ownerId),
        )
        .orderBy(desc(documents.updatedAt))
        .limit(options.limit ?? 100);
      return rows.map(summarize);
    },

    get: async (ownerId, id) => {
      const [row] = await db
        .select()
        .from(documents)
        .where(and(eq(documents.id, id), eq(documents.ownerId, ownerId)));
      return row ? { ...summarize(row), ownerId, body: row.body as WorksheetDocument } : null;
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
        await tx.insert(documentRevisions).values({ documentId: id, revision, body });
        return { ...summarize(row!), ownerId, body };
      });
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
        title: (row.body as WorksheetDocument).meta.title,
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
      return row ? (row.body as WorksheetDocument) : null;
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

/** Speicher auf PostgreSQL (Betrieb). */
export function createPostgresStorage(databaseUrl: string, assetDir: string): Storage {
  const { db, pool } = createDatabase(databaseUrl);
  return {
    users: userRepository(db),
    documents: documentRepository(db),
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
