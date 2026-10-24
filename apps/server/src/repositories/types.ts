import type { WorksheetDocument } from '@abgen/model';

export interface UserRecord {
  id: string;
  email: string;
  displayName: string;
  passwordHash: string;
  createdAt: Date;
}

export interface SessionRecord {
  tokenHash: string;
  userId: string;
  createdAt: Date;
  expiresAt: Date;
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
  findUserByEmail(email: string): Promise<UserRecord | null>;
  findUserById(id: string): Promise<UserRecord | null>;
  createUser(user: Omit<UserRecord, 'createdAt'>): Promise<UserRecord>;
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

export interface Storage {
  users: UserRepository;
  documents: DocumentRepository;
  /** Verbindung prüfen (für /api/health). */
  ping(): Promise<boolean>;
  close(): Promise<void>;
}
