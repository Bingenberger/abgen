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
  /** Eigener Ordner (`null` = oberste Ebene). */
  folderId?: string | null;
  /** Ordner in der Schulbibliothek (`null` = noch nicht einsortiert). */
  schoolFolderId?: string | null;
  /** Besitzerin – nur in der Schulbibliothek. */
  ownerId?: string;
}

export interface DocumentRecord extends Omit<DocumentSummary, 'ownerId'> {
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
  /**
   * Nur dieser Ordner (`null` = oberste Ebene bzw. „noch nicht einsortiert“), dann ohne
   * Grenze. Mit `query` wird ordnerübergreifend gesucht.
   */
  folderId?: string | null;
}

export interface FolderRecord {
  id: string;
  /** `null` = Ordner der Schulbibliothek. */
  ownerId: string | null;
  parentId: string | null;
  name: string;
  createdAt: Date;
}

export interface FolderSummary {
  id: string;
  parentId: string | null;
  name: string;
  /** Blätter direkt in diesem Ordner (bei Schulordnern nur freigegebene). */
  documentCount: number;
}

export interface FolderRepository {
  /** Eigene Ordner (`ownerId`) oder Schulordner (`null`). */
  list(ownerId: string | null): Promise<FolderSummary[]>;
  get(id: string): Promise<FolderRecord | null>;
  create(ownerId: string | null, parentId: string | null, name: string): Promise<FolderRecord>;
  update(
    id: string,
    patch: { name?: string; parentId?: string | null },
  ): Promise<FolderRecord | null>;
  /** Leer = keine Unterordner und kein Blatt darin. */
  isEmpty(id: string): Promise<boolean>;
  remove(id: string): Promise<boolean>;
  /** Freigegebene Blätter ohne Schulordner. */
  unsortedCount(): Promise<number>;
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
  /** Eigenes Blatt in einen Ordner legen; ändert weder Datum noch Fassung. */
  moveToFolder(ownerId: string, id: string, folderId: string | null): Promise<boolean>;
  /**
   * Blatt für die Schulbibliothek freigeben (Phase 8.4) und einsortieren. `ownerId` `null`
   * = ohne Besitzprüfung (nur für die Betreuung; dann nur Umsortieren von noch Freigegebenem
   * oder Herausnehmen). `shared: false` vergisst den Schulordner.
   */
  setSchoolShare(
    ownerId: string | null,
    id: string,
    shared: boolean,
    schoolFolderId?: string | null,
  ): Promise<boolean>;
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
  folders: FolderRepository;
  shares: ShareRepository;
  templates: TemplateRepository;
  assets: AssetRepository;
  dictionaries: DictionaryRepository;
  /** Dateien der Assets. */
  files: FileStore;
  /** Verbindung prüfen (für /api/health). */
  ping(): Promise<boolean>;
  close(): Promise<void>;
}
