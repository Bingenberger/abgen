import type { WorksheetDocument } from '@abgen/model';

export interface ApiUser {
  id: string;
  email: string;
  displayName: string;
}

export interface AuthState {
  needsFirstAccount: boolean;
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
}

export interface RevisionSummary {
  revision: number;
  createdAt: string;
  title: string;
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

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const response = await fetch(`/api${path}`, {
    credentials: 'same-origin',
    headers: init.body ? { 'Content-Type': 'application/json' } : {},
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

export const api = {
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

  listDocuments: (query?: string) =>
    request<{ documents: DocumentSummary[] }>(
      `/documents${query ? `?q=${encodeURIComponent(query)}` : ''}`,
    ),

  createDocument: (document: WorksheetDocument) =>
    request<{ id: string; revision: number; updatedAt: string }>('/documents', {
      method: 'POST',
      body: JSON.stringify({ document }),
    }),

  getDocument: (id: string) =>
    request<{ id: string; revision: number; updatedAt: string; document: WorksheetDocument }>(
      `/documents/${id}`,
    ),

  saveDocument: (id: string, document: WorksheetDocument) =>
    request<{ id: string; revision: number; updatedAt: string }>(`/documents/${id}`, {
      method: 'PUT',
      body: JSON.stringify({ document }),
    }),

  deleteDocument: (id: string) => request<{ ok: true }>(`/documents/${id}`, { method: 'DELETE' }),

  revisions: (id: string) =>
    request<{ revisions: RevisionSummary[] }>(`/documents/${id}/revisions`),

  restoreRevision: (id: string, revision: number) =>
    request<{ id: string; revision: number; restoredFrom: number; document: WorksheetDocument }>(
      `/documents/${id}/revisions/${revision}/restore`,
      { method: 'POST' },
    ),
};
