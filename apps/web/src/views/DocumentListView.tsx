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
/** Ort „Noch nicht einsortiert“ der Schulbibliothek. */
const UNSORTED = 'unsorted';
const UNSORTED_NAME = 'Noch nicht einsortiert';

/** Wofür die Auswahl der Schulordner gerade offen ist. */
type SchoolChoice = { entry: DocumentSummary; purpose: 'share' | 'resort' };

export function DocumentListView({
  authorId,
  isAdmin = false,
  onOpen,
  onCreated: opened,
}: DocumentListViewProps) {
  const [documents, setDocuments] = useState<DocumentSummary[] | null>(null);
  const [folders, setFolders] = useState<FolderSummary[]>([]);
  const [current, setCurrentState] = useState<string | null>(() => readCurrentFolder());
  const [moving, setMoving] = useState<DocumentSummary | null>(null);
  const [query, setQuery] = useState('');
  /** Während der Suche gelten keine Ordner: Treffer kommen aus allen. */
  const searching = query.trim() !== '';
  const [error, setError] = useState<string | null>(null);
  const [problems, setProblems] = useState<{ path: string; message: string }[]>([]);
  const [showTemplates, setShowTemplates] = useState(false);
  const [school, setSchool] = useState<DocumentSummary[] | null>(null);
  const [showSchool, setShowSchool] = useState(false);
  const [schoolFolders, setSchoolFolders] = useState<FolderSummary[]>([]);
  const [unsortedCount, setUnsortedCount] = useState(0);
  /** Offener Ort der Bibliothek: Schulordner-Id, `UNSORTED` oder `null` (oben). */
  const [schoolCurrent, setSchoolCurrent] = useState<string | null>(null);
  const [schoolChoice, setSchoolChoice] = useState<SchoolChoice | null>(null);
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

  // Schulbibliothek (Phase 8.4) mit Ordnern der Betreuung
  const loadSchoolFolders = useCallback(async () => {
    if (!backend.capabilities.schoolLibrary) return;
    try {
      const result = await api.schoolFolders();
      setSchoolFolders(result.folders);
      setUnsortedCount(result.unsortedCount);
      setSchoolCurrent((open) =>
        open && open !== UNSORTED && !result.folders.some((folder) => folder.id === open)
          ? null
          : open,
      );
    } catch {
      setSchoolFolders([]);
    }
  }, []);

  const loadSchool = useCallback(async () => {
    try {
      const term = query.trim();
      if (term) {
        setSchool((await api.schoolDocuments(term)).documents);
      } else if (schoolCurrent === null && schoolFolders.length > 0) {
        // Oben liegen nur Ordner; Blätter stecken in Ordnern oder „Noch nicht einsortiert“.
        setSchool([]);
      } else {
        const folder = schoolCurrent === UNSORTED ? null : schoolCurrent;
        setSchool((await api.schoolDocuments(undefined, folder)).documents);
      }
    } catch {
      setSchool([]);
    }
  }, [query, schoolCurrent, schoolFolders.length]);

  useEffect(() => {
    void loadSchoolFolders();
  }, [loadSchoolFolders]);

  useEffect(() => {
    if (showSchool) void loadSchool();
  }, [showSchool, loadSchool]);

  const refreshSchool = async () => {
    await loadSchoolFolders();
    if (showSchool) await loadSchool();
  };

  /** Freigeben, umsortieren oder herausnehmen; danach beide Listen neu laden. */
  const setSchoolShare = async (
    entry: DocumentSummary,
    shared: boolean,
    folderId?: string | null,
  ) => {
    try {
      await api.setSchoolShare(entry.id, shared, folderId);
      await Promise.all([load(query), refreshSchool()]);
    } catch (cause) {
      setError(cause instanceof ApiError ? cause.message : 'Freigeben fehlgeschlagen.');
    }
  };

  const copyFromSchool = async (id: string) => {
    try {
      const copy = await api.copyDocument(id);
      await onCreated(copy.id);
    } catch (cause) {
      setError(cause instanceof ApiError ? cause.message : 'Kopieren fehlgeschlagen.');
    }
  };

  /** „Für die Schule“: mit Schulordnern erst einsortieren, sonst direkt freigeben. */
  const toggleSchoolShare = async (entry: DocumentSummary) => {
    if (entry.sharedWithSchool) await setSchoolShare(entry, false);
    else if (schoolFolders.length > 0) setSchoolChoice({ entry, purpose: 'share' });
    else await setSchoolShare(entry, true, null);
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
          {query.trim() ? null : (
            <FolderBar
              label="Ordnerpfad Schulbibliothek"
              rootName="Schulbibliothek"
              folders={schoolFolders}
              current={schoolCurrent === UNSORTED ? null : schoolCurrent}
              onOpen={setSchoolCurrent}
              canEdit={isAdmin}
              {...(schoolCurrent === UNSORTED ? { virtualPlace: UNSORTED_NAME } : {})}
              extraTiles={
                schoolCurrent === null && schoolFolders.length > 0 && unsortedCount > 0 ? (
                  <li>
                    <button
                      type="button"
                      className="folder-tile"
                      aria-label={`Ordner ${UNSORTED_NAME} öffnen`}
                      onClick={() => setSchoolCurrent(UNSORTED)}
                    >
                      <FolderSimpleIcon size={22} weight="duotone" aria-hidden="true" />
                      <span className="folder-name">{UNSORTED_NAME}</span>
                      <span className="count-badge">{unsortedCount}</span>
                    </button>
                  </li>
                ) : undefined
              }
              onCreate={async (name, parentId) => {
                await api.createSchoolFolder(name, parentId);
                await loadSchoolFolders();
              }}
              onRename={async (id, name) => {
                await api.updateSchoolFolder(id, { name });
                await loadSchoolFolders();
              }}
              onMove={async (id, parentId) => {
                await api.updateSchoolFolder(id, { parentId });
                await loadSchoolFolders();
              }}
              onDelete={async (id) => {
                await api.deleteSchoolFolder(id);
                await loadSchoolFolders();
              }}
              onError={setError}
            />
          )}
          {school === null ? <p className="hint">Wird geladen …</p> : null}
          {school?.length === 0 && schoolFolders.length === 0 && !query.trim() ? (
            <p className="hint">Noch hat niemand ein Blatt für die Schule freigegeben.</p>
          ) : null}
          {school?.length === 0 && schoolCurrent !== null && !query.trim() ? (
            <p className="hint">Dieser Ordner ist leer.</p>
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
                  {query.trim() ? (
                    <span className="document-folder">
                      <FolderSimpleIcon size={12} aria-hidden="true" />{' '}
                      {pathText(schoolFolders, entry.schoolFolderId) || UNSORTED_NAME}
                    </span>
                  ) : null}
                </button>
                {isAdmin ? (
                  <span className="document-actions">
                    <button
                      type="button"
                      onClick={() => setSchoolChoice({ entry, purpose: 'resort' })}
                      aria-label={`${entry.title} einsortieren`}
                    >
                      Einsortieren …
                    </button>
                    <button
                      type="button"
                      className="document-delete"
                      onClick={() => {
                        if (!window.confirm(`„${entry.title}“ aus der Schulbibliothek nehmen?`)) {
                          return;
                        }
                        void setSchoolShare(entry, false);
                      }}
                      aria-label={`${entry.title} aus der Bibliothek nehmen`}
                    >
                      Aus der Bibliothek nehmen
                    </button>
                  </span>
                ) : null}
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
      {documents?.length === 0 && !searching && current ? (
        <p className="hint">Dieser Ordner ist leer.</p>
      ) : null}
      {/* Großer Leerzustand nur bei erfolgloser Suche oder wenn es noch gar nichts gibt. */}
      {documents?.length === 0 && (searching || (!current && folders.length === 0)) ? (
        <div className="empty-state">
          <span className="empty-icon">
            <FileTextIcon size={34} weight="duotone" aria-hidden="true" />
          </span>
          <h3>
            {searching
              ? 'Dazu gibt es kein Arbeitsblatt.'
              : 'Hier beginnt dein nächstes Arbeitsblatt'}
          </h3>
          <p>
            {searching
              ? 'Versuche einen anderen Titel oder Tag.'
              : 'Starte mit einem leeren Blatt oder nutze eine Vorlage für deine nächste Unterrichtsidee.'}
          </p>
          {!searching ? (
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
              {entry.sharedWithSchool && schoolFolders.length > 0 ? (
                <button
                  type="button"
                  onClick={() => setSchoolChoice({ entry, purpose: 'resort' })}
                  aria-label={`${entry.title} in der Schulbibliothek einsortieren`}
                >
                  Schulordner …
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

      {schoolChoice ? (
        <FolderPicker
          title="Ordner der Schulbibliothek wählen"
          folders={schoolFolders}
          allowRoot={false}
          rootLabel="Schulbibliothek"
          initial={schoolChoice.entry.schoolFolderId ?? null}
          onCancel={() => setSchoolChoice(null)}
          onChoose={(folderId) => {
            const { entry } = schoolChoice;
            setSchoolChoice(null);
            void setSchoolShare(entry, true, folderId);
          }}
        />
      ) : null}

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
