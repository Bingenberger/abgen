import type { WorksheetDocument } from '@abgen/model';
import {
  ApiError,
  type ApiUser,
  type AuthState,
  type DocumentSummary,
  type FolderPatch,
  type FolderSummary,
  type PrintOptions,
  type RevisionSummary,
  type ShareSummary,
  type TemplateSummary,
  type UserDictionary,
} from './types.js';

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const response = await fetch(`/api${path}`, {
    credentials: 'same-origin',
    headers: {
      'X-Abgen-Request': '1',
      ...(init.body ? { 'Content-Type': 'application/json' } : {}),
    },
    ...init,
  });
  if (!response.ok) {
    const body = (await response.json().catch(() => ({}))) as {
      error?: string;
      message?: string;
      problems?: { path: string; message: string }[];
    };
    throw new ApiError(
      response.status,
      body.message ?? body.error ?? `Der Server antwortete mit ${response.status}.`,
      body.problems,
    );
  }
  return (await response.json()) as T;
}

/** Suchanfrage für Listen: `q` und Ordner (`root`/`unsorted`/Id). */
function listQuery(query: string | undefined, folder: string | undefined): string {
  const params = new URLSearchParams();
  if (query) params.set('q', query);
  if (folder) params.set('folder', folder);
  const text = params.toString();
  return text ? `?${text}` : '';
}

/** Dateien herunterladen: Antwort als Blob samt Dateiname aus dem Header. */
/** Pausen zwischen den Versuchen, solange der PDF-Dienst belegt ist (ms). */
const BUSY_RETRY_MS = [1_000, 2_000, 3_000, 4_000, 5_000, 5_000, 5_000];

/**
 * Der PDF-Dienst nimmt nur einen Auftrag gleichzeitig an und antwortet sonst mit
 * 429. Drucken mehrere Lehrkräfte zugleich, wird kurz gewartet und erneut versucht
 * (insgesamt etwa eine halbe Minute), statt sofort einen Fehler zu zeigen.
 */
async function whileBusy<T>(request: () => Promise<T>): Promise<T> {
  for (const pause of BUSY_RETRY_MS) {
    try {
      return await request();
    } catch (error) {
      if (!(error instanceof ApiError) || error.status !== 429) throw error;
      await new Promise((resolve) => setTimeout(resolve, pause));
    }
  }
  return request();
}

async function download(
  path: string,
  init: RequestInit = {},
): Promise<{ blob: Blob; fileName: string }> {
  const response = await fetch(`/api${path}`, {
    credentials: 'same-origin',
    headers: {
      'X-Abgen-Request': '1',
      ...(init.body ? { 'Content-Type': 'application/json' } : {}),
    },
    ...init,
  });
  if (!response.ok) {
    const problem = (await response.json().catch(() => ({}))) as {
      error?: string;
      message?: string;
    };
    throw new ApiError(
      response.status,
      problem.message ?? problem.error ?? `Der Server antwortete mit ${response.status}.`,
    );
  }
  const disposition = response.headers.get('Content-Disposition') ?? '';
  const match = /filename="([^"]+)"/.exec(disposition);
  return { blob: await response.blob(), fileName: match?.[1] ?? 'download' };
}

/** Alle Aufrufe der abgen-API (Server-Fassung). */
export const serverApi = {
  authState: () => request<AuthState>('/auth/state'),

  me: () => request<{ user: ApiUser }>('/auth/me'),

  login: (email: string, password: string) =>
    request<{ user: ApiUser }>('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    }),

  register: (email: string, password: string, displayName: string) =>
    request<{ user: ApiUser }>('/auth/register', {
      method: 'POST',
      body: JSON.stringify({ email, password, displayName }),
    }),

  logout: () => request<{ ok: true }>('/auth/logout', { method: 'POST' }),

  changePassword: (current: string, next: string) =>
    request<{ ok: true }>('/auth/password', {
      method: 'POST',
      body: JSON.stringify({ current, next }),
    }),

  listUsers: () => request<{ users: ApiUser[] }>('/users'),

  createUser: (email: string, displayName: string, role: 'admin' | 'teacher') =>
    request<{ user: ApiUser; password: string }>('/users', {
      method: 'POST',
      body: JSON.stringify({ email, displayName, role }),
    }),

  updateUser: (
    id: string,
    patch: Partial<Pick<ApiUser, 'displayName' | 'email' | 'role' | 'active'>>,
  ) =>
    request<{ user: ApiUser }>(`/users/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(patch),
    }),

  resetPassword: (id: string) =>
    request<{ password: string; user: ApiUser }>(`/users/${id}/password`, { method: 'POST' }),

  /** `folder`: weglassen = alle, `null` = oberste Ebene, sonst Ordner-Id. */
  listDocuments: (query?: string, folder?: string | null) =>
    request<{ documents: DocumentSummary[] }>(
      `/documents${listQuery(query, folder === undefined ? undefined : (folder ?? 'root'))}`,
    ),

  createDocument: (document: WorksheetDocument) =>
    request<{ id: string; revision: number; updatedAt: string }>('/documents', {
      method: 'POST',
      body: JSON.stringify({ document }),
    }),

  /** `token` ersetzt die Anmeldung beim Drucken und bei geteilten Blättern (Phase 4). */
  getDocument: (id: string, token?: string) =>
    request<{ id: string; revision: number; updatedAt: string; document: WorksheetDocument }>(
      `/documents/${id}${token ? `?token=${encodeURIComponent(token)}` : ''}`,
    ),

  saveDocument: (id: string, document: WorksheetDocument) =>
    request<{ id: string; revision: number; updatedAt: string }>(`/documents/${id}`, {
      method: 'PUT',
      body: JSON.stringify({ document }),
    }),

  // --- Phase 8.4: Schulbibliothek ---

  /** `folder`: weglassen = alle, `null` = noch nicht einsortiert, sonst Schulordner-Id. */
  schoolDocuments: (query?: string, folder?: string | null) =>
    request<{ documents: DocumentSummary[] }>(
      `/documents/school${listQuery(query, folder === undefined ? undefined : (folder ?? 'unsorted'))}`,
    ),

  /** Freigeben und einsortieren; die Betreuung darf Freigegebenes umsortieren/herausnehmen. */
  setSchoolShare: (id: string, shared: boolean, folderId?: string | null) =>
    request<{ shared: boolean; folderId: string | null }>(`/documents/${id}/school`, {
      method: 'PUT',
      body: JSON.stringify(folderId === undefined ? { shared } : { shared, folderId }),
    }),

  // --- Ordner ---

  listFolders: () => request<{ folders: FolderSummary[] }>('/folders'),

  createFolder: (name: string, parentId: string | null) =>
    request<{ folder: FolderSummary }>('/folders', {
      method: 'POST',
      body: JSON.stringify({ name, parentId }),
    }),

  updateFolder: (id: string, patch: FolderPatch) =>
    request<{ folder: FolderSummary }>(`/folders/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(patch),
    }),

  deleteFolder: (id: string) => request<{ ok: true }>(`/folders/${id}`, { method: 'DELETE' }),

  moveDocument: (id: string, folderId: string | null) =>
    request<{ folderId: string | null }>(`/documents/${id}/folder`, {
      method: 'PUT',
      body: JSON.stringify({ folderId }),
    }),

  schoolFolders: () =>
    request<{ folders: FolderSummary[]; unsortedCount: number }>('/school/folders'),

  createSchoolFolder: (name: string, parentId: string | null) =>
    request<{ folder: FolderSummary }>('/school/folders', {
      method: 'POST',
      body: JSON.stringify({ name, parentId }),
    }),

  updateSchoolFolder: (id: string, patch: FolderPatch) =>
    request<{ folder: FolderSummary }>(`/school/folders/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(patch),
    }),

  deleteSchoolFolder: (id: string) =>
    request<{ ok: true }>(`/school/folders/${id}`, { method: 'DELETE' }),

  copyDocument: (id: string) =>
    request<{ id: string; title: string }>(`/documents/${id}/copy`, { method: 'POST' }),

  deleteDocument: (id: string) => request<{ ok: true }>(`/documents/${id}`, { method: 'DELETE' }),

  // --- Phase 4: Drucken, Vorlagen, Austausch ---

  /** PDF erzeugen lassen; `token` erlaubt den Druck über einen Freigabe-Link. */
  printPdf: (id: string, options: PrintOptions, token?: string) =>
    whileBusy(() =>
      download(`/documents/${id}/pdf`, {
        method: 'POST',
        body: JSON.stringify(token ? { ...options, token } : options),
      }),
    ),

  exportDocument: (id: string) => download(`/documents/${id}/export`),

  importDocument: async (file: File) => {
    const body = new FormData();
    body.set('file', file);
    const response = await fetch('/api/documents/import', {
      method: 'POST',
      credentials: 'same-origin',
      headers: { 'X-Abgen-Request': '1' },
      body,
    });
    if (!response.ok) {
      const problem = (await response.json().catch(() => ({}))) as {
        error?: string;
        message?: string;
        problems?: { path: string; message: string }[];
      };
      throw new ApiError(
        response.status,
        problem.message ?? problem.error ?? 'Die Datei ließ sich nicht einlesen.',
        problem.problems,
      );
    }
    return (await response.json()) as { id: string; title: string };
  },

  templates: () =>
    request<{ templates: TemplateSummary[]; defaultTemplateId: string | null }>('/templates'),

  saveTemplate: (input: {
    title: string;
    category: string;
    scope: 'private' | 'school';
    document: WorksheetDocument;
  }) =>
    request<{ id: string; title: string }>('/templates', {
      method: 'POST',
      body: JSON.stringify(input),
    }),

  deleteTemplate: (id: string) => request<{ ok: true }>(`/templates/${id}`, { method: 'DELETE' }),

  setTemplateFavorite: (id: string, favorite: boolean) =>
    request<{ id: string; favorite: boolean }>(`/templates/${id}/favorite`, {
      method: 'PUT',
      body: JSON.stringify({ favorite }),
    }),

  setDefaultTemplate: (templateId: string | null) =>
    request<{ templateId: string | null }>('/templates/default', {
      method: 'PUT',
      body: JSON.stringify({ templateId }),
    }),

  /** Blatt einer Vorlage zum Einfügen in ein bestehendes Blatt (nicht gespeichert). */
  templateDocument: (templateId: string) =>
    request<{ document: WorksheetDocument }>(
      `/templates/${encodeURIComponent(templateId)}/document`,
    ),

  createFromTemplate: (templateId: string, title?: string) =>
    request<{ id: string; revision: number; updatedAt: string }>('/documents/from-template', {
      method: 'POST',
      body: JSON.stringify(title ? { templateId, title } : { templateId }),
    }),

  /** Persönliches Wörterbuch: Silben, eigene Wörter, Wortsuch-Themen. */
  dictionary: () =>
    request<{ dictionary: UserDictionary }>('/dictionary').then((result) => result.dictionary),

  saveDictionary: (patch: Partial<UserDictionary>) =>
    request<{ dictionary: UserDictionary }>('/dictionary', {
      method: 'PUT',
      body: JSON.stringify(patch),
    }).then((result) => result.dictionary),

  shares: (id: string) => request<{ shares: ShareSummary[] }>(`/documents/${id}/shares`),

  createShare: (id: string, days?: number) =>
    request<{ token: string; tokenHash: string; url: string; expiresAt: string | null }>(
      `/documents/${id}/shares`,
      { method: 'POST', body: JSON.stringify(days ? { days } : {}) },
    ),

  deleteShare: (id: string, tokenHash: string) =>
    request<{ ok: true }>(`/documents/${id}/shares/${tokenHash}`, { method: 'DELETE' }),

  revisions: (id: string) =>
    request<{ revisions: RevisionSummary[] }>(`/documents/${id}/revisions`),

  restoreRevision: (id: string, revision: number) =>
    request<{ id: string; revision: number; restoredFrom: number; document: WorksheetDocument }>(
      `/documents/${id}/revisions/${revision}/restore`,
      { method: 'POST' },
    ),
};
