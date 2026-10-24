import { useCallback, useEffect, useState } from 'react';
import { createDocument } from '@abgen/model';
import { api, ApiError, type DocumentSummary } from '../api/client.js';

export interface DocumentListViewProps {
  authorId: string;
  onOpen(id: string): void;
  onCreated(id: string): void;
}

const formatDate = (value: string) =>
  new Date(value).toLocaleString('de-DE', { dateStyle: 'medium', timeStyle: 'short' });

/** Dokumentliste mit Vorschaubild und Suche nach Titel und Tags (Phase 1.7). */
export function DocumentListView({ authorId, onOpen, onCreated }: DocumentListViewProps) {
  const [documents, setDocuments] = useState<DocumentSummary[] | null>(null);
  const [query, setQuery] = useState('');
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async (search: string) => {
    try {
      const result = await api.listDocuments(search.trim() || undefined);
      setDocuments(result.documents);
      setError(null);
    } catch (cause) {
      setError(cause instanceof ApiError ? cause.message : 'Liste konnte nicht geladen werden.');
    }
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => void load(query), query ? 250 : 0);
    return () => clearTimeout(timer);
  }, [load, query]);

  const create = async () => {
    try {
      const document = createDocument({ authorId });
      const created = await api.createDocument(document);
      onCreated(created.id);
    } catch (cause) {
      setError(cause instanceof ApiError ? cause.message : 'Anlegen fehlgeschlagen.');
    }
  };

  const remove = async (id: string, title: string) => {
    if (!window.confirm(`„${title}“ wirklich löschen?`)) return;
    await api.deleteDocument(id);
    await load(query);
  };

  return (
    <main className="documents">
      <div className="documents-head">
        <h2>Meine Arbeitsblätter</h2>
        <label className="field search">
          <span className="visually-hidden">Suche nach Titel oder Tag</span>
          <input
            type="search"
            placeholder="Suche nach Titel oder Tag"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
          />
        </label>
        <button type="button" onClick={() => void create()}>
          Neues Arbeitsblatt
        </button>
      </div>

      {error ? (
        <p className="error" role="alert">
          {error}
        </p>
      ) : null}

      {documents === null ? <p className="hint">Wird geladen …</p> : null}
      {documents?.length === 0 ? (
        <p className="hint">
          {query
            ? 'Dazu gibt es kein Arbeitsblatt.'
            : 'Noch keine Arbeitsblätter. Lege das erste an.'}
        </p>
      ) : null}

      <ul className="document-grid">
        {(documents ?? []).map((entry) => (
          <li key={entry.id}>
            <button type="button" className="document-card" onClick={() => onOpen(entry.id)}>
              <span
                className="document-preview"
                /* Das Vorschaubild erzeugt der Server aus dem Dokumentmodell. */
                dangerouslySetInnerHTML={{ __html: entry.preview }}
              />
              <strong>{entry.title}</strong>
              <span className="document-meta">
                {formatDate(entry.updatedAt)} · Fassung {entry.revision}
              </span>
              {entry.tags.length > 0 ? (
                <span className="document-tags">{entry.tags.join(' · ')}</span>
              ) : null}
            </button>
            <button
              type="button"
              className="document-delete"
              onClick={() => void remove(entry.id, entry.title)}
              aria-label={`${entry.title} löschen`}
            >
              Löschen
            </button>
          </li>
        ))}
      </ul>
    </main>
  );
}
