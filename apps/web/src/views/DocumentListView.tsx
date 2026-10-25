import { useCallback, useEffect, useRef, useState } from 'react';
import { createDocument } from '@abgen/model';
import { api, ApiError, type DocumentSummary } from '../api/client.js';
import { TemplateGallery } from './TemplateGallery.js';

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
  const [showTemplates, setShowTemplates] = useState(false);
  const [school, setSchool] = useState<DocumentSummary[] | null>(null);
  const [showSchool, setShowSchool] = useState(false);
  const fileInput = useRef<HTMLInputElement | null>(null);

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

  // Schulbibliothek (Phase 8.4)
  const loadSchool = useCallback(async () => {
    try {
      const result = await api.schoolDocuments(query.trim() || undefined);
      setSchool(result.documents);
    } catch {
      setSchool([]);
    }
  }, [query]);

  useEffect(() => {
    if (showSchool) void loadSchool();
  }, [showSchool, loadSchool]);

  const copyFromSchool = async (id: string) => {
    try {
      const copy = await api.copyDocument(id);
      onCreated(copy.id);
    } catch (cause) {
      setError(cause instanceof ApiError ? cause.message : 'Kopieren fehlgeschlagen.');
    }
  };

  const toggleSchoolShare = async (entry: DocumentSummary) => {
    await api.setSchoolShare(entry.id, !entry.sharedWithSchool).catch(() => undefined);
    await load(query);
  };

  /** „Neu“ nimmt die Standardvorlage, sonst ein leeres Blatt (Phase 4.3). */
  const create = async () => {
    try {
      const { defaultTemplateId } = await api.templates().catch(() => ({
        defaultTemplateId: null,
      }));
      if (defaultTemplateId) {
        const fromTemplate = await api.createFromTemplate(defaultTemplateId);
        onCreated(fromTemplate.id);
        return;
      }
      const document = createDocument({ authorId });
      const created = await api.createDocument(document);
      onCreated(created.id);
    } catch (cause) {
      setError(cause instanceof ApiError ? cause.message : 'Anlegen fehlgeschlagen.');
    }
  };

  /** Austauschdatei einlesen (Phase 4.4). */
  const importFile = async (file: File | undefined) => {
    if (!file) return;
    try {
      const imported = await api.importDocument(file);
      onCreated(imported.id);
    } catch (cause) {
      setError(cause instanceof ApiError ? cause.message : 'Die Datei ließ sich nicht einlesen.');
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
        <button
          type="button"
          aria-expanded={showTemplates}
          onClick={() => setShowTemplates((open) => !open)}
        >
          Aus Vorlage …
        </button>
        <button type="button" onClick={() => fileInput.current?.click()}>
          Datei einlesen
        </button>
        <button
          type="button"
          aria-expanded={showSchool}
          onClick={() => setShowSchool((open) => !open)}
        >
          Schulbibliothek
        </button>
        <input
          ref={fileInput}
          type="file"
          accept=".ablatt,application/zip"
          aria-label="Arbeitsblatt einlesen"
          hidden
          onChange={(event) => {
            void importFile(event.target.files?.[0]);
            event.target.value = '';
          }}
        />
      </div>

      {showTemplates ? <TemplateGallery onCreated={onCreated} /> : null}

      {showSchool ? (
        <section className="school-library" aria-label="Schulbibliothek">
          <h3>Schulbibliothek</h3>
          {school === null ? <p className="hint">Wird geladen …</p> : null}
          {school?.length === 0 ? (
            <p className="hint">Noch hat niemand ein Blatt für die Schule freigegeben.</p>
          ) : null}
          <ul className="document-grid">
            {(school ?? []).map((entry) => (
              <li key={entry.id}>
                <button
                  type="button"
                  className="document-card"
                  onClick={() => void copyFromSchool(entry.id)}
                  aria-label={`${entry.title} kopieren`}
                >
                  <span
                    className="document-preview"
                    /* Das Vorschaubild erzeugt der Server aus dem Dokumentmodell. */
                    dangerouslySetInnerHTML={{ __html: entry.preview }}
                  />
                  <strong>{entry.title}</strong>
                  <span className="document-meta">von {entry.ownerName ?? 'unbekannt'}</span>
                </button>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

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
            <span className="document-actions">
              <button
                type="button"
                onClick={() => void toggleSchoolShare(entry)}
                aria-label={`${entry.title} ${
                  entry.sharedWithSchool
                    ? 'aus der Schulbibliothek nehmen'
                    : 'für die Schule freigeben'
                }`}
              >
                {entry.sharedWithSchool ? 'Freigabe zurück' : 'Für die Schule'}
              </button>
              <button
                type="button"
                className="document-delete"
                onClick={() => void remove(entry.id, entry.title)}
                aria-label={`${entry.title} löschen`}
              >
                Löschen
              </button>
            </span>
          </li>
        ))}
      </ul>
    </main>
  );
}
