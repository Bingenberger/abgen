import { activeCollaboration, snapshotBody } from '../platform/collab-state.js';
import { storedDocument } from './upgrade.js';
import { credentialVersion } from '../platform/private.js';
import { newId, type WorksheetDocument } from '@abgen/model';
import { pagePreviewSvg } from '@abgen/render';
import { createMemoryFileStore } from '../assets/store.js';
import type {
  AssetRecord,
  AssetRepository,
  DictionaryRepository,
  UserDictionary,
  DocumentRecord,
  DocumentRepository,
  DocumentSummary,
  FolderRecord,
  FolderRepository,
  ListOptions,
  RevisionSummary,
  SessionRecord,
  ShareRecord,
  ShareRepository,
  Storage,
  TemplateRecord,
  TemplateRepository,
  TemplateSummary,
  UserRecord,
  UserRepository,
} from './types.js';

/**
 * Speicher im Arbeitsspeicher – für Tests und für `STORAGE=memory` beim
 * Ausprobieren ohne Datenbank. Nach einem Neustart ist alles weg.
 */
export function createMemoryStorage(): Storage {
  const collabStates = new Map<string, Uint8Array>();
  const users = new Map<string, UserRecord>();
  const sessions = new Map<string, SessionRecord>();
  const documents = new Map<string, DocumentRecord>();
  const folders = new Map<string, FolderRecord>();
  const assets = new Map<string, AssetRecord>();
  const dictionaries = new Map<string, UserDictionary>();
  const shares = new Map<string, ShareRecord>();
  const templates = new Map<string, TemplateRecord>();
  const favorites = new Map<string, Set<string>>();
  const defaults = new Map<string, string>();
  const files = createMemoryFileStore();
  const revisions = new Map<
    string,
    { revision: number; createdAt: Date; body: WorksheetDocument }[]
  >();

  const userRepository: UserRepository = {
    countUsers: async () => users.size,
    listUsers: async () =>
      [...users.values()].sort((a, b) => a.displayName.localeCompare(b.displayName, 'de-DE')),
    findUserByEmail: async (email) =>
      [...users.values()].find((user) => user.email === email.toLowerCase()) ?? null,
    findUserById: async (id) => users.get(id) ?? null,
    createUser: async (user) => {
      const record: UserRecord = {
        ...user,
        email: user.email.toLowerCase(),
        createdAt: new Date(),
      };
      users.set(record.id, record);
      return record;
    },
    updateUser: async (id, patch) => {
      const record = users.get(id);
      if (!record) return null;
      const next: UserRecord = {
        ...record,
        ...patch,
        ...(patch.email ? { email: patch.email.toLowerCase() } : {}),
      };
      users.set(id, next);
      return next;
    },
    setPassword: async (id, passwordHash, mustChangePassword) => {
      const record = users.get(id);
      if (record) users.set(id, { ...record, passwordHash, mustChangePassword });
    },
    deleteSessionsForUser: async (userId) => {
      for (const [hash, session] of sessions) {
        if (session.userId === userId) sessions.delete(hash);
      }
    },
    createSession: async (session) => {
      const user = users.get(session.userId);
      if (!user || !user.active || credentialVersion(user) !== session.version) return false;
      sessions.set(session.tokenHash, session);
      return true;
    },
    findSession: async (tokenHash) => sessions.get(tokenHash) ?? null,
    deleteSession: async (tokenHash) => {
      sessions.delete(tokenHash);
    },
    deleteExpiredSessions: async (now) => {
      let removed = 0;
      for (const [hash, session] of sessions) {
        if (session.expiresAt <= now) {
          sessions.delete(hash);
          removed += 1;
        }
      }
      return removed;
    },
  };

  const hydrated = (record: DocumentRecord): DocumentRecord => {
    const snapshot = collabStates.get(record.id);
    const body = (snapshot ? snapshotBody(snapshot) : null) ?? storedDocument(record.body);
    return {
      ...record,
      body,
      title: body.meta.title,
      output: body.setup.output,
      tags: body.meta.tags,
    };
  };

  const summarize = (record: DocumentRecord): DocumentSummary => ({
    id: record.id,
    title: record.title,
    output: record.output,
    tags: record.tags,
    updatedAt: record.updatedAt,
    revision: record.revision,
    preview: record.preview,
    ...(record.sharedWithSchool ? { sharedWithSchool: true } : {}),
    folderId: record.folderId ?? null,
    schoolFolderId: record.schoolFolderId ?? null,
  });

  const matches = (record: DocumentRecord, options: ListOptions) => {
    const query = options.query?.trim().toLowerCase();
    return !query
      ? true
      : record.title.toLowerCase().includes(query) ||
          record.tags.some((tag) => tag.toLowerCase().includes(query));
  };

  /** Ordneransicht (ohne Suche) zeigt alles, sonst gilt die Grenze. */
  const limited = (options: ListOptions) =>
    options.folderId !== undefined && !options.query?.trim() ? Infinity : (options.limit ?? 100);

  const inFolder = (folderId: string | null | undefined, options: ListOptions) =>
    options.folderId === undefined || options.query?.trim()
      ? true
      : (folderId ?? null) === options.folderId;

  const documentRepository: DocumentRepository = {
    list: async (ownerId, options = {}) =>
      [...documents.values()]
        .filter((record) => record.ownerId === ownerId)
        .filter((record) => inFolder(record.folderId, options) && matches(record, options))
        .sort((a, b) => b.updatedAt.getTime() - a.updatedAt.getTime())
        .slice(0, limited(options))
        .map(summarize),

    get: async (ownerId, id) => {
      const record = documents.get(id);
      return record && record.ownerId === ownerId ? hydrated(record) : null;
    },

    getAny: async (id) => {
      const record = documents.get(id);
      return record ? hydrated(record) : null;
    },

    create: async (ownerId, body) => {
      const id = newId();
      const record: DocumentRecord = {
        id,
        ownerId,
        title: body.meta.title,
        output: body.setup.output,
        tags: body.meta.tags,
        updatedAt: new Date(),
        revision: 1,
        preview: pagePreviewSvg(body),
        body,
      };
      documents.set(id, record);
      revisions.set(id, [{ revision: 1, createdAt: record.updatedAt, body }]);
      return record;
    },

    update: async (ownerId, id, body) => {
      const existing = documents.get(id);
      if (!existing || existing.ownerId !== ownerId) return null;
      const revision = existing.revision + 1;
      const record: DocumentRecord = {
        ...existing,
        title: body.meta.title,
        output: body.setup.output,
        tags: body.meta.tags,
        updatedAt: new Date(),
        revision,
        preview: pagePreviewSvg(body),
        body,
      };
      documents.set(id, record);
      if (!activeCollaboration.has(id)) collabStates.delete(id);
      revisions.set(id, [
        ...(revisions.get(id) ?? []),
        { revision, createdAt: record.updatedAt, body },
      ]);
      return record;
    },

    moveToFolder: async (ownerId, id, folderId) => {
      const existing = documents.get(id);
      if (!existing || existing.ownerId !== ownerId) return false;
      documents.set(id, { ...existing, folderId });
      return true;
    },

    setSchoolShare: async (ownerId, id, shared, schoolFolderId = null) => {
      const existing = documents.get(id);
      if (!existing || (ownerId !== null && existing.ownerId !== ownerId)) return false;
      // Die Betreuung sortiert nur um, was noch freigegeben ist.
      if (ownerId === null && shared && !existing.sharedWithSchool) return false;
      documents.set(id, {
        ...existing,
        sharedWithSchool: shared,
        schoolFolderId: shared ? schoolFolderId : null,
      });
      return true;
    },

    schoolLibrary: async (options = {}) =>
      [...documents.values()]
        .filter((record) => record.sharedWithSchool === true)
        .filter((record) => inFolder(record.schoolFolderId, options) && matches(record, options))
        .sort((a, b) => b.updatedAt.getTime() - a.updatedAt.getTime())
        .slice(0, limited(options))
        .map((record) => ({
          ...summarize(record),
          sharedWithSchool: true,
          ownerId: record.ownerId,
          ownerName: users.get(record.ownerId)?.displayName ?? 'unbekannt',
        })),

    remove: async (ownerId, id) => {
      const existing = documents.get(id);
      if (!existing || existing.ownerId !== ownerId) return false;
      documents.delete(id);
      collabStates.delete(id);
      revisions.delete(id);
      return true;
    },

    revisions: async (ownerId, id): Promise<RevisionSummary[]> => {
      const record = documents.get(id);
      if (!record || record.ownerId !== ownerId) return [];
      return (revisions.get(id) ?? [])
        .map((entry) => ({
          revision: entry.revision,
          createdAt: entry.createdAt,
          title: entry.body.meta.title,
        }))
        .sort((a, b) => b.revision - a.revision);
    },

    revision: async (ownerId, id, revision) => {
      const record = documents.get(id);
      if (!record || record.ownerId !== ownerId) return null;
      const body = (revisions.get(id) ?? []).find((entry) => entry.revision === revision)?.body;
      return body ? storedDocument(body) : null;
    },
  };

  const folderRepository: FolderRepository = {
    list: async (ownerId) =>
      [...folders.values()]
        .filter((folder) => folder.ownerId === ownerId)
        .map((folder) => ({
          id: folder.id,
          parentId: folder.parentId,
          name: folder.name,
          documentCount: [...documents.values()].filter((record) =>
            ownerId === null
              ? record.sharedWithSchool === true && record.schoolFolderId === folder.id
              : record.folderId === folder.id,
          ).length,
        })),
    get: async (id) => folders.get(id) ?? null,
    create: async (ownerId, parentId, name) => {
      const folder: FolderRecord = { id: newId(), ownerId, parentId, name, createdAt: new Date() };
      folders.set(folder.id, folder);
      return folder;
    },
    update: async (id, patch) => {
      const existing = folders.get(id);
      if (!existing) return null;
      const folder: FolderRecord = {
        ...existing,
        ...(patch.name !== undefined ? { name: patch.name } : {}),
        ...(patch.parentId !== undefined ? { parentId: patch.parentId } : {}),
      };
      folders.set(id, folder);
      return folder;
    },
    isEmpty: async (id) =>
      ![...folders.values()].some((folder) => folder.parentId === id) &&
      ![...documents.values()].some(
        (record) => record.folderId === id || record.schoolFolderId === id,
      ),
    remove: async (id) => folders.delete(id),
    unsortedCount: async () =>
      [...documents.values()].filter(
        (record) => record.sharedWithSchool === true && !record.schoolFolderId,
      ).length,
  };

  const assetRepository: AssetRepository = {
    create: async (asset) => {
      const record: AssetRecord = { ...asset, createdAt: new Date() };
      assets.set(record.id, record);
      return record;
    },
    findByHash: async (hash) => [...assets.values()].find((asset) => asset.hash === hash) ?? null,
    get: async (id) => assets.get(id) ?? null,
    list: async (limit = 100) =>
      [...assets.values()]
        .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())
        .slice(0, limit),
  };

  const shareRepository: ShareRepository = {
    create: async (share) => {
      const record: ShareRecord = { ...share, createdAt: new Date() };
      shares.set(record.tokenHash, record);
      return record;
    },
    find: async (tokenHash) => {
      const record = shares.get(tokenHash);
      if (!record) return null;
      if (record.expiresAt && record.expiresAt <= new Date()) {
        shares.delete(tokenHash);
        return null;
      }
      return record;
    },
    listForDocument: async (ownerId, documentId) =>
      [...shares.values()].filter(
        (share) =>
          share.ownerId === ownerId && share.documentId === documentId && share.kind === 'link',
      ),
    remove: async (ownerId, tokenHash) => {
      const record = shares.get(tokenHash);
      if (!record || record.ownerId !== ownerId) return false;
      shares.delete(tokenHash);
      return true;
    },
    deleteExpired: async (now) => {
      let removed = 0;
      for (const [hash, share] of shares) {
        if (share.expiresAt && share.expiresAt <= now) {
          shares.delete(hash);
          removed += 1;
        }
      }
      return removed;
    },
  };

  const summarizeTemplate = (record: TemplateRecord): TemplateSummary => ({
    id: record.id,
    ownerId: record.ownerId,
    title: record.title,
    output: record.output,
    category: record.category,
    scope: record.scope,
    updatedAt: record.updatedAt,
    preview: record.preview,
  });

  const templateRepository: TemplateRepository = {
    list: async (userId) =>
      [...templates.values()]
        .filter((record) => record.ownerId === userId || record.scope === 'school')
        .sort((a, b) => a.title.localeCompare(b.title, 'de-DE'))
        .map(summarizeTemplate),

    get: async (userId, id) => {
      const record = templates.get(id);
      if (!record) return null;
      return record.ownerId === userId || record.scope === 'school'
        ? { ...record, body: storedDocument(record.body) }
        : null;
    },

    create: async (ownerId, input) => {
      const record: TemplateRecord = {
        id: newId(),
        ownerId,
        title: input.title,
        output: input.body.setup.output,
        category: input.category,
        scope: input.scope,
        updatedAt: new Date(),
        preview: pagePreviewSvg(input.body),
        body: input.body,
      };
      templates.set(record.id, record);
      return record;
    },

    update: async (ownerId, id, patch) => {
      const record = templates.get(id);
      if (!record || record.ownerId !== ownerId) return null;
      const next: TemplateRecord = {
        ...record,
        ...(patch.title === undefined ? {} : { title: patch.title }),
        ...(patch.category === undefined ? {} : { category: patch.category }),
        ...(patch.scope === undefined ? {} : { scope: patch.scope }),
        updatedAt: new Date(),
      };
      templates.set(id, next);
      return next;
    },

    remove: async (ownerId, id) => {
      const record = templates.get(id);
      if (!record || record.ownerId !== ownerId) return false;
      templates.delete(id);
      for (const set of favorites.values()) set.delete(id);
      return true;
    },

    favorites: async (userId) => [...(favorites.get(userId) ?? [])],

    setFavorite: async (userId, id, favorite) => {
      const set = favorites.get(userId) ?? new Set<string>();
      if (favorite) set.add(id);
      else set.delete(id);
      favorites.set(userId, set);
    },

    defaultTemplate: async (userId) => defaults.get(userId) ?? null,

    setDefaultTemplate: async (userId, id) => {
      if (id) defaults.set(userId, id);
      else defaults.delete(userId);
    },
  };

  const dictionaryRepository: DictionaryRepository = {
    get: async (userId) =>
      dictionaries.get(userId) ?? { syllables: {}, spelling: [], wordsearchTopics: {} },
    save: async (userId, dictionary) => {
      dictionaries.set(userId, dictionary);
      return dictionary;
    },
  };

  return {
    ready: async () => true,
    collab: {
      load: async (id) => collabStates.get(id)?.slice() ?? null,
      save: async (id, snapshot) => {
        if (snapshot.byteLength > 4 * 1024 * 1024)
          throw new Error('Collaboration snapshot too large');
        if (!documents.has(id)) throw new Error('Document no longer exists');
        collabStates.set(id, snapshot.slice());
      },
    },
    users: userRepository,
    documents: documentRepository,
    folders: folderRepository,
    shares: shareRepository,
    templates: templateRepository,
    assets: assetRepository,
    dictionaries: dictionaryRepository,
    files,
    ping: async () => true,
    close: async () => {
      collabStates.clear();
      users.clear();
      sessions.clear();
      documents.clear();
      revisions.clear();
      shares.clear();
      templates.clear();
      favorites.clear();
      defaults.clear();
      assets.clear();
      dictionaries.clear();
    },
  };
}
