import type { WorksheetDocument } from '@abgen/model';
import type { FileStore } from '../assets/store.js';

export type UserRole = 'admin' | 'teacher';

export interface UserRecord {
  id: string;
  email: string;
  displayName: string;
  passwordHash: string;
  /** `admin` betreut die Instanz und verwaltet Konten (Vorgabe V5). */
  role: UserRole;
  /** Nach dem Zurücksetzen ist ein neues Passwort nötig. */
  mustChangePassword: boolean;
  active: boolean;
  createdAt: Date;
}

export interface SessionRecord {
  tokenHash: string;
  userId: string;
  createdAt: Date;
  expiresAt: Date;
}

export interface AssetRecord {
  id: string;
  kind: 'image' | 'sound' | 'font';
  mime: string;
  hash: string;
  meta: { name: string; tags: string[]; widthPx?: number; heightPx?: number; durationMs?: number };
  license: {
    spdx: string;
    author?: string;
    sourceUrl?: string;
    attributionRequired: boolean;
    attributionText?: string;
  };
  createdAt: Date;
}

export interface AssetRepository {
  create(asset: Omit<AssetRecord, 'createdAt'>): Promise<AssetRecord>;
  findByHash(hash: string): Promise<AssetRecord | null>;
  get(id: string): Promise<AssetRecord | null>;
  list(limit?: number): Promise<AssetRecord[]>;
}

export interface DocumentSummary {
  id: string;
  title: string;
  output: string;
  tags: string[];
  updatedAt: Date;
  revision: number;
  /** Vorschaubild der ersten Seite als SVG. */
  preview: string;
}

export interface DocumentRecord extends DocumentSummary {
  ownerId: string;
  body: WorksheetDocument;
}

export interface RevisionSummary {
  revision: number;
  createdAt: Date;
  title: string;
}

export interface ListOptions {
  /** Suche in Titel und Tags. */
  query?: string;
  limit?: number;
}

/** Zugriff auf Konten und Sitzungen. */
export interface UserRepository {
  countUsers(): Promise<number>;
  listUsers(): Promise<UserRecord[]>;
  findUserByEmail(email: string): Promise<UserRecord | null>;
  findUserById(id: string): Promise<UserRecord | null>;
  createUser(user: Omit<UserRecord, 'createdAt'>): Promise<UserRecord>;
  updateUser(
    id: string,
    patch: Partial<Pick<UserRecord, 'displayName' | 'email' | 'role' | 'active'>>,
  ): Promise<UserRecord | null>;
  setPassword(id: string, passwordHash: string, mustChangePassword: boolean): Promise<void>;
  deleteSessionsForUser(userId: string): Promise<void>;
  createSession(session: SessionRecord): Promise<void>;
  findSession(tokenHash: string): Promise<SessionRecord | null>;
  deleteSession(tokenHash: string): Promise<void>;
  deleteExpiredSessions(now: Date): Promise<number>;
}

/** Zugriff auf Dokumente und ihre Revisionen. */
export interface DocumentRepository {
  list(ownerId: string, options?: ListOptions): Promise<DocumentSummary[]>;
  get(ownerId: string, id: string): Promise<DocumentRecord | null>;
  create(ownerId: string, body: WorksheetDocument): Promise<DocumentRecord>;
  /** Speichert einen neuen Stand und legt eine Revision ab. */
  update(ownerId: string, id: string, body: WorksheetDocument): Promise<DocumentRecord | null>;
  remove(ownerId: string, id: string): Promise<boolean>;
  revisions(ownerId: string, id: string): Promise<RevisionSummary[]>;
  revision(ownerId: string, id: string, revision: number): Promise<WorksheetDocument | null>;
}

export interface UserDictionary {
  syllables: Record<string, string>;
  /** Eigene Wörter für die Rechtschreibprüfung. */
  spelling: string[];
  wordsearchTopics: Record<string, string[]>;
}

export interface DictionaryRepository {
  get(userId: string): Promise<UserDictionary>;
  save(userId: string, dictionary: UserDictionary): Promise<UserDictionary>;
}

export interface Storage {
  users: UserRepository;
  documents: DocumentRepository;
  assets: AssetRepository;
  dictionaries: DictionaryRepository;
  /** Dateien der Assets. */
  files: FileStore;
  /** Verbindung prüfen (für /api/health). */
  ping(): Promise<boolean>;
  close(): Promise<void>;
}
