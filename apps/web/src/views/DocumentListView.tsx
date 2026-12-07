import { backend } from '../backend/index.js';
import { BackupBanner } from '../components/BackupBanner.js';
import { ImportProblems } from '../components/ImportProblems.js';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  PlusIcon,
  UploadSimpleIcon,
  SquaresFourIcon,
  BooksIcon,
  MagnifyingGlassIcon,
  TrashIcon,
  ShareNetworkIcon,
  FileTextIcon,
  ArrowRightIcon,
  FolderSimpleIcon,
} from '@phosphor-icons/react';
import { createDocument, folderPath } from '@abgen/model';
import { api, ApiError, type DocumentSummary, type FolderSummary } from '../api/client.js';
import { FolderBar, draggableDocument } from '../components/folders/FolderBar.js';
import { FolderPicker } from '../components/folders/FolderPicker.js';
import { readCurrentFolder, writeCurrentFolder } from '../components/folders/currentFolder.js';
import { TemplateGallery } from './TemplateGallery.js';

export interface DocumentListViewProps {
  authorId: string;
  /** Betreuung: pflegt die Ordner der Schulbibliothek. */
  isAdmin?: boolean;
  onOpen(id: string): void;
  onCreated(id: string): void;
}

/** Ordnerpfad als Text, z. B. „Deutsch › Lesen“. */
const pathText = (folders: FolderSummary[], id: string | null | undefined) =>
  folderPath(folders, id ?? null)
    .map((folder) => folder.name)
    .join(' › ');

const formatDate = (value: string) =>
  new Date(value).toLocaleString('de-DE', { dateStyle: 'medium', timeStyle: 'short' });

/** Dokumentliste mit Vorschaubild und Suche nach Titel und Tags (Phase 1.7). */
export function DocumentListView({ authorId, onOpen, onCreated: opened }: DocumentListViewProps) {
  const [documents, setDocuments] = useState<DocumentSummary[] | null>(null);
  const [folders, setFolders] = useState<FolderSummary[]>([]);
  const [current, setCurrentState] = useState<string | null>(() => readCurrentFolder());
  const [moving, setMoving] = useState<DocumentSummary | null>(null);
  const [query, setQuery] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [problems, setProblems] = useState<{ path: string; message: string }[]>([]);
  const [showTemplates, setShowTemplates] = useState(false);
  const [school, setSchool] = useState<DocumentSummary[] | null>(null);
  const [showSchool, setShowSchool] = useState(false);
  const fileInput = useRef<HTMLInputElement | null>(null);

  const setCurrent = useCallback((id: string | null) => {
    setCurrentState(id);
    writeCurrentFolder(id);
  }, []);

  const loadFolders = useCallback(async () => {
    try {
      const result = await api.listFolders();
      setFolders(result.folders);
      // Gemerkter Ordner gelöscht (etwa in einem anderen Tab): oben weitermachen.
      setCurrentState((open) => {
        if (open && !result.folders.some((folder) => folder.id === open)) {
          writeCurrentFolder(null);
          return null;
        }
        return open;
      });
    } catch {
      setFolders([]);
    }
  }, []);

  const load = useCallback(
    async (search: string) => {
      try {
        const term = search.trim();
        // Suche läuft über alle Ordner; sonst nur der offene Ordner.
        const result = await api.listDocuments(term || undefined, term ? undefined : current);
        setDocuments(result.documents);
        setError(null);
      } catch (cause) {
        setError(cause instanceof ApiError ? cause.message : 'Liste konnte nicht geladen werden.');
      }
    },
    [current],
  );

  useEffect(() => {
    void loadFolders();
  }, [loadFolders]);

  useEffect(() => {
    const timer = setTimeout(() => void load(query), query ? 250 : 0);
    return () => clearTimeout(timer);
  }, [load, query]);

  const refresh = async () => {
    await Promise.all([load(query), loadFolders()]);
  };

  /** Neue Blätter landen im offenen Ordner. */
  const onCreated = async (id: string) => {
    if (current) await api.moveDocument(id, current).catch(() => undefined);
    opened(id);
  };

  const moveDocument = async (id: string, folderId: string | null) => {
    try {
      await api.moveDocument(id, folderId);
      await refresh();
    } catch (cause) {
      setError(cause instanceof ApiError ? cause.message : 'Verschieben fehlgeschlagen.');
    }
  };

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
      await onCreated(copy.id);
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
        await onCreated(fromTemplate.id);
        return;
      }
      const document = createDocument({ authorId });
      const created = await api.createDocument(document);
      await onCreated(created.id);
    } catch (cause) {
      setError(cause instanceof ApiError ? cause.message : 'Anlegen fehlgeschlagen.');
    }
  };

  /** Austauschdatei einlesen (Phase 4.4). */
  const importFile = async (file: File | undefined) => {
    if (!file) return;
    setProblems([]);
    try {
      const imported = await api.importDocument(file);
      await onCreated(imported.id);
    } catch (cause) {
      setError(cause instanceof ApiError ? cause.message : 'Die Datei ließ sich nicht einlesen.');
      setProblems(cause instanceof ApiError ? (cause.problems ?? []) : []);
    }
  };

  const remove = async (id: string, title: string) => {
    if (!window.confirm(`„${title}“ wirklich löschen?`)) return;
    await api.deleteDocument(id);
    await refresh();
  };

  return (
    <main className="documents">
      <div className="documents-head">
        <div className="documents-heading">
          <h2>Meine Arbeitsblätter</h2>
          <span className="count-badge">{documents?.length ?? '…'}</span>
        </div>
        <label className="field search">
          <MagnifyingGlassIcon size={19} aria-hidden="true" />
          <span className="visually-hidden">Suche nach Titel oder Tag</span>
          <input
            type="search"
            placeholder="Suche nach Titel oder Tag"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
          />
        </label>
        <button type="button" className="primary" onClick={() => void create()}>
          <PlusIcon size={19} weight="bold" aria-hidden="true" /> Neues Arbeitsblatt
        </button>
        <button
          type="button"
          aria-expanded={showTemplates}
          onClick={() => setShowTemplates((open) => !open)}
        >
          <SquaresFourIcon size={19} aria-hidden="true" /> Aus Vorlage …
        </button>
        <button type="button" onClick={() => fileInput.current?.click()}>
          <UploadSimpleIcon size={19} aria-hidden="true" /> Datei einlesen
        </button>
        {backend.capabilities.schoolLibrary ? (
          <button
            type="button"
            aria-expanded={showSchool}
            onClick={() => setShowSchool((open) => !open)}
          >
            <BooksIcon size={19} aria-hidden="true" /> Schulbibliothek
          </button>
        ) : null}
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

      {backend.backup ? (
        <BackupBanner backup={backend.backup} onRestored={() => void refresh()} />
      ) : null}

      {showTemplates ? <TemplateGallery onCreated={(id) => void onCreated(id)} /> : null}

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
        <div className="error" role="alert">
          <p>{error}</p>
          <ImportProblems problems={problems} />
        </div>
      ) : null}

      {query.trim() ? null : (
        <FolderBar
          label="Ordnerpfad"
          rootName="Meine Arbeitsblätter"
          folders={folders}
          current={current}
          onOpen={setCurrent}
          canEdit
          onCreate={async (name, parentId) => {
            await api.createFolder(name, parentId);
            await loadFolders();
          }}
          onRename={async (id, name) => {
            await api.updateFolder(id, { name });
            await loadFolders();
          }}
          onMove={async (id, parentId) => {
            await api.updateFolder(id, { parentId });
            await loadFolders();
          }}
          onDelete={async (id) => {
            await api.deleteFolder(id);
            await loadFolders();
          }}
          onError={setError}
          onDropDocument={(id, folderId) => void moveDocument(id, folderId)}
        />
      )}

      {documents === null ? <p className="hint">Wird geladen …</p> : null}
      {documents?.length === 0 && current && !query.trim() ? (
        <p className="hint">Dieser Ordner ist leer.</p>
      ) : null}
      {documents?.length === 0 && !(current && !query.trim()) ? (
        <div className="empty-state">
          <span className="empty-icon">
            <FileTextIcon size={34} weight="duotone" aria-hidden="true" />
          </span>
          <h3>
            {query ? 'Dazu gibt es kein Arbeitsblatt.' : 'Hier beginnt dein nächstes Arbeitsblatt'}
          </h3>
          <p>
            {query
              ? 'Versuche einen anderen Titel oder Tag.'
              : 'Starte mit einem leeren Blatt oder nutze eine Vorlage für deine nächste Unterrichtsidee.'}
          </p>
          {!query ? (
            <button className="primary" type="button" onClick={() => void create()}>
              Erstes Blatt gestalten <ArrowRightIcon size={18} aria-hidden="true" />
            </button>
          ) : null}
        </div>
      ) : null}

      <ul className="document-grid">
        {(documents ?? []).map((entry) => (
          <li key={entry.id} {...draggableDocument(entry.id)}>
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
              {query.trim() && entry.folderId ? (
                <span className="document-folder">
                  <FolderSimpleIcon size={12} aria-hidden="true" />{' '}
                  {pathText(folders, entry.folderId)}
                </span>
              ) : null}
            </button>
            <span className="document-actions">
              <button
                type="button"
                onClick={() => setMoving(entry)}
                aria-label={`${entry.title} verschieben`}
              >
                Verschieben …
              </button>
              {backend.capabilities.schoolLibrary ? (
                <button
                  type="button"
                  onClick={() => void toggleSchoolShare(entry)}
                  aria-label={`${entry.title} ${
                    entry.sharedWithSchool
                      ? 'aus der Schulbibliothek nehmen'
                      : 'für die Schule freigeben'
                  }`}
                >
                  <ShareNetworkIcon size={16} aria-hidden="true" />
                  {entry.sharedWithSchool ? 'Freigabe zurück' : 'Für die Schule'}
                </button>
              ) : null}
              <button
                type="button"
                className="document-delete"
                onClick={() => void remove(entry.id, entry.title)}
                aria-label={`${entry.title} löschen`}
              >
                <TrashIcon size={17} aria-hidden="true" /> Löschen
              </button>
            </span>
          </li>
        ))}
      </ul>

      {moving ? (
        <FolderPicker
          title={`„${moving.title}“ verschieben`}
          folders={folders}
          allowRoot
          rootLabel="Oben (ohne Ordner)"
          initial={moving.folderId ?? null}
          onCancel={() => setMoving(null)}
          onChoose={(folderId) => {
            const id = moving.id;
            setMoving(null);
            void moveDocument(id, folderId);
          }}
        />
      ) : null}
    </main>
  );
}
