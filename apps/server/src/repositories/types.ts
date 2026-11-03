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
  version?: string | undefined;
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
  /** In der Schulbibliothek sichtbar (Phase 8.4). */
  sharedWithSchool?: boolean;
  /** Name der Lehrkraft, die das Blatt freigegeben hat. */
  ownerName?: string;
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
  createSession(session: SessionRecord): Promise<boolean>;
  findSession(tokenHash: string): Promise<SessionRecord | null>;
  deleteSession(tokenHash: string): Promise<void>;
  deleteExpiredSessions(now: Date): Promise<number>;
}

/** Zugriff auf Dokumente und ihre Revisionen. */
export interface DocumentRepository {
  list(ownerId: string, options?: ListOptions): Promise<DocumentSummary[]>;
  get(ownerId: string, id: string): Promise<DocumentRecord | null>;
  /** Ohne Besitzprüfung – nur für Freigabe-Links und den PDF-Dienst. */
  getAny(id: string): Promise<DocumentRecord | null>;
  create(ownerId: string, body: WorksheetDocument): Promise<DocumentRecord>;
  /** Speichert einen neuen Stand und legt eine Revision ab. */
  update(ownerId: string, id: string, body: WorksheetDocument): Promise<DocumentRecord | null>;
  remove(ownerId: string, id: string): Promise<boolean>;
  /** Blatt für die Schulbibliothek freigeben (Phase 8.4). */
  setSchoolShare(ownerId: string, id: string, shared: boolean): Promise<boolean>;
  /** Alle Blätter der Schulbibliothek. */
  schoolLibrary(options?: ListOptions): Promise<DocumentSummary[]>;
  revisions(ownerId: string, id: string): Promise<RevisionSummary[]>;
  revision(ownerId: string, id: string, revision: number): Promise<WorksheetDocument | null>;
}

/** Freigabe-Link oder kurzlebiger Render-Token (Phase 4.1/4.4). */
export interface ShareRecord {
  tokenHash: string;
  documentId: string;
  ownerId: string;
  /** `link` = geteiltes Blatt, `render` = Auftrag an den PDF-Dienst. */
  kind: 'link' | 'render';
  createdAt: Date;
  /** `null` = unbegrenzt gültig. */
  expiresAt: Date | null;
}

export interface ShareRepository {
  create(share: Omit<ShareRecord, 'createdAt'>): Promise<ShareRecord>;
  find(tokenHash: string): Promise<ShareRecord | null>;
  listForDocument(ownerId: string, documentId: string): Promise<ShareRecord[]>;
  remove(ownerId: string, tokenHash: string): Promise<boolean>;
  deleteExpired(now: Date): Promise<number>;
}

/** Kurzcode eines digitalen Blatts (Phase 7.5). */
export interface PlayCodeRecord {
  code: string;
  documentId: string;
  ownerId: string;
  collectResults: boolean;
  createdAt: Date;
}

export interface SubmissionRecord {
  id: string;
  documentId: string;
  documentRevision: number;
  pseudonymId: string;
  answers: Record<string, string | number | boolean | null>;
  attempts: Record<string, number>;
  completed: boolean;
  completedAt: Date | null;
}

export interface PlayRepository {
  createCode(input: Omit<PlayCodeRecord, 'createdAt'>): Promise<PlayCodeRecord>;
  findCode(code: string): Promise<PlayCodeRecord | null>;
  codesForDocument(ownerId: string, documentId: string): Promise<PlayCodeRecord[]>;
  removeCode(ownerId: string, code: string): Promise<boolean>;
  /** Abgabe speichern; je Pseudonym und Dokument gibt es genau eine. */
  saveSubmission(input: Omit<SubmissionRecord, 'id'>): Promise<SubmissionRecord>;
  submissions(ownerId: string, documentId: string): Promise<SubmissionRecord[]>;
}

export type TemplateScope = 'private' | 'school';

export interface TemplateSummary {
  id: string;
  ownerId: string;
  title: string;
  output: string;
  category: string;
  scope: TemplateScope;
  updatedAt: Date;
  /** Vorschaubild der ersten Seite als SVG. */
  preview: string;
}

export interface TemplateRecord extends TemplateSummary {
  body: WorksheetDocument;
}

export interface TemplateRepository {
  /** Eigene Vorlagen und die der Schule. */
  list(userId: string): Promise<TemplateSummary[]>;
  get(userId: string, id: string): Promise<TemplateRecord | null>;
  create(
    ownerId: string,
    input: { title: string; category: string; scope: TemplateScope; body: WorksheetDocument },
  ): Promise<TemplateRecord>;
  update(
    ownerId: string,
    id: string,
    patch: {
      title?: string | undefined;
      category?: string | undefined;
      scope?: TemplateScope | undefined;
    },
  ): Promise<TemplateRecord | null>;
  remove(ownerId: string, id: string): Promise<boolean>;
  /** Favoriten je Konto; `id` darf auch eine mitgelieferte Vorlage sein. */
  favorites(userId: string): Promise<string[]>;
  setFavorite(userId: string, id: string, favorite: boolean): Promise<void>;
  /** Vorlage, die „Neues Arbeitsblatt“ verwendet; `null` = leeres Blatt. */
  defaultTemplate(userId: string): Promise<string | null>;
  setDefaultTemplate(userId: string, id: string | null): Promise<void>;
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

export interface CollabRepository {
  load(documentId: string): Promise<Uint8Array | null>;
  save(documentId: string, snapshot: Uint8Array): Promise<void>;
}
export interface Storage {
  collab: CollabRepository;
  ready(): Promise<boolean>;
  users: UserRepository;
  documents: DocumentRepository;
  shares: ShareRepository;
  templates: TemplateRepository;
  play: PlayRepository;
  assets: AssetRepository;
  dictionaries: DictionaryRepository;
  /** Dateien der Assets. */
  files: FileStore;
  /** Verbindung prüfen (für /api/health). */
  ping(): Promise<boolean>;
  close(): Promise<void>;
}
