import { useEffect, useRef, useState, type ReactNode } from 'react';
import { MagnifyingGlassIcon } from '@phosphor-icons/react';
import {
  entriesFor,
  recentImages,
  searchPalette,
  UEBEN_TOPICS,
  THEMES,
  TOOL_MIME,
  type InsertThemeId,
  type PaletteAction,
  type PaletteEntry,
  type ThemeId,
} from '../../palette/palette.js';
import { insertItem } from '../../state/actions.js';
import { useEditorStore } from '../../state/editorStore.js';
import { insertUploadedImages } from '../../state/imageImport.js';
import { useUiStore } from '../../state/uiStore.js';
import type { ImageSource } from '../../api/assets.js';
import { ExercisePreview } from './ExercisePreview.js';
import { FieldCatalog, type CatalogType } from '../choices/FieldCatalog.js';
import { ImageUploadDialog } from '../ImageUploadDialog.js';
import { TextLibraryDialog } from '../texts/TextLibraryDialog.js';
import { WordListWorkshop } from '../wordlists/WordListWorkshop.js';
import { TemplatePicker } from './TemplatePicker.js';

export interface PencilCaseProps {
  /** Inhalt des Themas „Seiten“. */
  pages: ReactNode;
}

/**
 * Federmäppchen: schwebende Leiste unten mit fünf Themen; ein Klick öffnet
 * darüber die Auswahl. Kacheln fügen per Klick in die Blattmitte ein oder
 * lassen sich aufs Blatt ziehen.
 */
/** Übungen mit echter Mini-Vorschau; Nummer und Lösungsfelder zeigen ihr Symbol. */
const PREVIEW_TYPES = new Set<string>(['task', 'wordSearch', 'letterCloud']);

export function PencilCase({ pages }: PencilCaseProps) {
  const tray = useUiStore((state) => state.tray);
  const openTray = useUiStore((state) => state.openTray);
  const pinned = useUiStore((state) => state.pagesPinned);
  const setPinned = useUiStore((state) => state.setPagesPinned);
  const [query, setQuery] = useState('');
  const [topic, setTopic] = useState(UEBEN_TOPICS[0]!.id);
  const [dragging, setDragging] = useState(false);
  const [catalog, setCatalog] = useState<CatalogType | null>(null);
  const [imageTab, setImageTab] = useState<'upload' | ImageSource | null>(null);
  const [libraryOpen, setLibraryOpen] = useState(false);
  const [wordListsOpen, setWordListsOpen] = useState(false);
  const [templateOpen, setTemplateOpen] = useState(false);
  const root = useRef<HTMLDivElement | null>(null);
  const buttons = useRef(new Map<ThemeId, HTMLButtonElement>());

  const close = (focusTheme = false) => {
    const current = useUiStore.getState().tray;
    openTray(null);
    setQuery('');
    setDragging(false);
    if (focusTheme && current) buttons.current.get(current)?.focus();
  };

  // Esc schließt zuerst die Auswahl (vor allen anderen Tastenkürzeln);
  // ein Klick außerhalb schließt sie ebenfalls.
  useEffect(() => {
    if (!tray) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== 'Escape' || document.querySelector('dialog[open]')) return;
      event.preventDefault();
      event.stopImmediatePropagation();
      close(true);
    };
    const onPointer = (event: PointerEvent) => {
      if (root.current?.contains(event.target as Node)) return;
      if ((event.target as Element | null)?.closest?.('dialog')) return;
      // Menüs der Seiten-Auswahl hängen an <body>, gehören aber dazu.
      if ((event.target as Element | null)?.closest?.('.page-menu')) return;
      close();
    };
    window.addEventListener('keydown', onKey, true);
    window.addEventListener('pointerdown', onPointer);
    return () => {
      window.removeEventListener('keydown', onKey, true);
      window.removeEventListener('pointerdown', onPointer);
    };
    // close liest den Zustand selbst; nur bei Themenwechsel neu binden.
  }, [tray]);

  const run = (action: PaletteAction) => {
    switch (action.kind) {
      case 'insert':
        insertItem(action.type, action.options ?? {});
        close();
        return;
      case 'catalog':
        // Die Auswahl bleibt offen: Esc im Katalog kehrt zur Kachel zurück.
        setCatalog(action.type);
        return;
      case 'image':
        setImageTab(action.tab);
        close();
        return;
      case 'library':
        setLibraryOpen(true);
        close();
        return;
      case 'wordlists':
        setWordListsOpen(true);
        close();
        return;
      case 'template':
        setTemplateOpen(true);
        close();
        return;
      case 'recentImage': {
        const asset = useEditorStore.getState().document.assets[action.assetId];
        if (asset) insertUploadedImages([asset]);
        close();
        return;
      }
      default:
        return;
    }
  };

  const theme = THEMES.find((entry) => entry.id === tray) ?? null;
  const results = query.trim() ? searchPalette(query) : null;

  const tile = (entry: PaletteEntry) => {
    const draggable = entry.action.kind === 'insert' && entry.action.type !== 'image';
    return (
      <li key={entry.key}>
        <button
          type="button"
          className="palette-tile"
          data-theme={entry.theme}
          {...(entry.action.kind === 'insert' && entry.action.options?.taskKind
            ? { 'data-task-kind': entry.action.options.taskKind }
            : {})}
          title={entry.hint}
          draggable={draggable}
          onDragStart={(event) => {
            if (entry.action.kind !== 'insert') return;
            event.dataTransfer.setData(
              TOOL_MIME,
              JSON.stringify({ type: entry.action.type, options: entry.action.options ?? {} }),
            );
            event.dataTransfer.effectAllowed = 'copy';
            // Das Blatt muss zum Ablegen frei sein: Auswahl ausblenden, nicht entfernen –
            // erst nach dem Start, sonst bricht WebKit das Ziehen ab.
            window.setTimeout(() => setDragging(true), 0);
          }}
          onDragEnd={() => close()}
          onClick={() => run(entry.action)}
        >
          {entry.action.kind === 'insert' && PREVIEW_TYPES.has(entry.action.type) ? (
            <ExercisePreview
              type={entry.action.type}
              {...(entry.action.options ? { options: entry.action.options } : {})}
              width={96}
              height={54}
            />
          ) : (
            <span className="palette-icon" aria-hidden="true">
              {entry.icon}
            </span>
          )}
          <span>{entry.label}</span>
        </button>
      </li>
    );
  };

  const grouped = (entries: PaletteEntry[]) => {
    const sections = new Map<string, PaletteEntry[]>();
    for (const entry of entries) {
      const key = entry.section ?? '';
      sections.set(key, [...(sections.get(key) ?? []), entry]);
    }
    return [...sections].map(([section, list]) => (
      <div key={section || 'main'} className="palette-section">
        {section ? <h3>{section}</h3> : null}
        <ul className="palette-grid">{list.map(tile)}</ul>
      </div>
    ));
  };

  return (
    <div className="pencil-case-root" ref={root}>
      {theme ? (
        <div
          className={`palette-tray${dragging ? ' is-dragging' : ''}`}
          role="dialog"
          aria-label={theme.label}
          data-theme={theme.id}
        >
          {theme.id === 'seiten' ? (
            <div className="palette-pages">{pages}</div>
          ) : (
            <>
              <label className="palette-search">
                <MagnifyingGlassIcon size={17} aria-hidden="true" />
                <input
                  aria-label="Felder suchen"
                  placeholder="Feld, Übung oder Baustein suchen …"
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                />
              </label>
              {results ? (
                results.length ? (
                  <ul className="palette-grid">{results.map(tile)}</ul>
                ) : (
                  <p className="hint" role="status">
                    Keine passenden Felder gefunden.
                  </p>
                )
              ) : theme.id === 'ueben' ? (
                <>
                  <div className="tabs palette-topics" role="tablist" aria-label="Themen">
                    {UEBEN_TOPICS.map((entry) => (
                      <button
                        key={entry.id}
                        type="button"
                        role="tab"
                        id={`ueben-tab-${entry.id}`}
                        aria-selected={topic === entry.id}
                        aria-controls={`ueben-panel-${entry.id}`}
                        onClick={() => setTopic(entry.id)}
                      >
                        {entry.label}
                      </button>
                    ))}
                  </div>
                  <div
                    role="tabpanel"
                    id={`ueben-panel-${topic}`}
                    aria-labelledby={`ueben-tab-${topic}`}
                  >
                    <ul className="palette-grid">
                      {(
                        UEBEN_TOPICS.find((entry) => entry.id === topic) ?? UEBEN_TOPICS[0]!
                      ).entries.map(tile)}
                    </ul>
                  </div>
                </>
              ) : (
                grouped([
                  ...entriesFor(theme.id as InsertThemeId),
                  ...(theme.id === 'bilder'
                    ? recentImages(useEditorStore.getState().document)
                    : []),
                ])
              )}
            </>
          )}
        </div>
      ) : null}

      <nav className="pencil-case" aria-label="Federmäppchen">
        {THEMES.map((entry) => (
          <button
            key={entry.id}
            type="button"
            data-theme={entry.id}
            aria-label={entry.label}
            aria-expanded={tray === entry.id || (entry.id === 'seiten' && pinned)}
            ref={(element) => {
              if (element) buttons.current.set(entry.id, element);
            }}
            onClick={() => {
              setQuery('');
              // Angeheftete Seiten: der Knopf löst sie wieder.
              if (entry.id === 'seiten' && pinned) {
                setPinned(false);
                return;
              }
              openTray(tray === entry.id ? null : entry.id);
            }}
          >
            <span className="pencil-icon" aria-hidden="true">
              {entry.icon}
            </span>
            <span>{entry.label}</span>
          </button>
        ))}
      </nav>

      {catalog ? (
        <FieldCatalog
          type={catalog}
          onClose={() => setCatalog(null)}
          onChoose={(options) => {
            insertItem(catalog, options);
            setCatalog(null);
            close();
          }}
        />
      ) : null}
      <ImageUploadDialog
        open={imageTab !== null}
        {...(imageTab ? { initialTab: imageTab } : {})}
        onClose={() => setImageTab(null)}
        onUploaded={(assets) => insertUploadedImages(assets)}
      />
      <TextLibraryDialog open={libraryOpen} onClose={() => setLibraryOpen(false)} />
      <WordListWorkshop open={wordListsOpen} onClose={() => setWordListsOpen(false)} />
      <TemplatePicker open={templateOpen} onClose={() => setTemplateOpen(false)} />
    </div>
  );
}
