export interface ApiUser {
  id: string;
  email: string;
  displayName: string;
  /** `admin` betreut die Instanz und verwaltet Konten (Vorgabe V5). */
  role: 'admin' | 'teacher';
  mustChangePassword: boolean;
  active: boolean;
}

export interface AuthState {
  needsFirstAccount: boolean;
  localSetupRequired?: boolean;
  registrationOpen: boolean;
}

export interface DocumentSummary {
  id: string;
  title: string;
  output: string;
  tags: string[];
  updatedAt: string;
  revision: number;
  /** Vorschaubild der ersten Seite als SVG. */
  preview: string;
  /** In der Schulbibliothek sichtbar (Phase 8.4). */
  sharedWithSchool?: boolean;
  /** Wer das Blatt freigegeben hat. */
  ownerName?: string;
  /** Eigener Ordner (`null` = oberste Ebene). */
  folderId?: string | null;
  /** Ordner in der Schulbibliothek (`null` = noch nicht einsortiert). */
  schoolFolderId?: string | null;
  /** Besitzerin – nur in der Schulbibliothek. */
  ownerId?: string;
}

export interface FolderSummary {
  id: string;
  parentId: string | null;
  name: string;
  /** Blätter direkt in diesem Ordner. */
  documentCount: number;
}

export interface FolderPatch {
  name?: string;
  parentId?: string | null;
}

export interface RevisionSummary {
  revision: number;
  createdAt: string;
  title: string;
}

export interface TemplateSummary {
  id: string;
  title: string;
  category: string;
  scope: 'private' | 'school' | 'builtin';
  description?: string;
  preview: string;
  favorite: boolean;
  isDefault: boolean;
  builtIn: boolean;
  updatedAt?: string;
}

export interface UserDictionary {
  /** Wort → Silben mit „=“ (Phase 5.1). */
  syllables: Record<string, string>;
  /** Eigene Wörter für die Rechtschreibprüfung. */
  spelling: string[];
  /** Eigene Themenlisten für das Wortsuchrätsel. */
  wordsearchTopics: Record<string, string[]>;
}

export interface ShareSummary {
  tokenHash: string;
  createdAt: string;
  expiresAt: string | null;
}

/** Einstellungen des Druckdialogs (Phase 4.2). */
export interface PrintOptions {
  mode: 'worksheet' | 'solution' | 'both';
  variants: number;
  reroll: boolean;
  jobSeed?: number;
  bleed: boolean;
  /** Eine Lerngruppe oder alle benutzten nacheinander; ohne Angabe alle Felder. */
  level?: 'all' | 'basic' | 'standard' | 'advanced' | undefined;
  /** Lerngruppen-Zeichen aufs Blatt (Voreinstellung an). */
  stars?: boolean | undefined;
  /** Zwei A5-Seiten auf ein A4-Blatt: jede Seite doppelt oder fortlaufend. */
  twoUp?: 'duplicate' | 'sequential' | undefined;
}

export class ApiError extends Error {
  constructor(
    readonly status: number,
    message: string,
    readonly problems?: { path: string; message: string }[],
  ) {
    super(message);
    this.name = 'ApiError';
  }
}
