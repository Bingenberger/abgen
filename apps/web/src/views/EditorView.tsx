import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowLeftIcon,
  ArrowCounterClockwiseIcon,
  ArrowClockwiseIcon,
  PrinterIcon,
  ShareNetworkIcon,
  MinusIcon,
  PlusIcon,
  CornersOutIcon,
  CursorClickIcon,
  SlidersHorizontalIcon,
  SquaresFourIcon,
} from '@phosphor-icons/react';
import { openPrintPreview } from '../api/printPreview.js';
import { FieldCatalog, type CatalogType } from '../components/choices/FieldCatalog.js';
import { insertItem, watchTextEditing } from '../state/actions.js';
import { useViewStore } from '../state/viewStore.js';
import { Canvas } from '../components/Canvas.js';
import { RevisionDialog } from '../components/RevisionDialog.js';
import { FrameDialog } from '../components/FrameDialog.js';
import { PageSetupDialog } from '../components/PageSetupDialog.js';
import { PrintDialog } from '../components/PrintDialog.js';
import { ShareDialog } from '../components/ShareDialog.js';
import { TemplateDialog } from '../components/TemplateDialog.js';
import { SyllableDialog } from '../components/SyllableDialog.js';
import { LibraryDialog } from '../components/LibraryDialog.js';
import { ImageUploadDialog } from '../components/ImageUploadDialog.js';
import { ImageEditorDialog } from '../components/ImageEditor.js';
import { insertUploadedImages, useImageImportStore } from '../state/imageImport.js';
import { CollabBar } from '../components/CollabBar.js';
import { HelpDialog } from '../components/HelpDialog.js';
import { LayerPanel } from '../components/LayerPanel.js';
import { MenuBar } from '../components/MenuBar.js';
import { PagePanel } from '../components/PagePanel.js';
import { PropertiesPanel } from '../components/PropertiesPanel.js';
import { PencilCase } from '../components/editor/PencilCase.js';
import { useKeyboardShortcuts } from '../hooks/useKeyboardShortcuts.js';
import { useEditorStore } from '../state/editorStore.js';
import { useSelectionStore } from '../state/selectionStore.js';

export interface EditorViewProps {
  /** Speichern wird von der Dokumentverwaltung bereitgestellt (Phase 1.7). */
  onSave?: () => Promise<void>;
  /** Zurück zur Dokumentliste. */
  onClose?: () => void;
  saveState?: 'gespeichert' | 'ungespeichert' | 'speichert' | 'fehler';
  saveError?: string | null;
}

/** Editor-Kern: Menü, Seiten- und Ebenenliste, Zeichenfläche, Eigenschaften. */
export function EditorView({ onSave, onClose, saveState, saveError }: EditorViewProps) {
  const [helpOpen, setHelpOpen] = useState(false);
  const [insertCatalog, setInsertCatalog] = useState<CatalogType | null>(null);
  const [previewError, setPreviewError] = useState<string | null>(null);
  const [mobilePanel, setMobilePanel] = useState<'canvas' | 'tools' | 'properties'>('canvas');
  const zoom = useViewStore((state) => state.zoom);
  const zoomBy = useViewStore((state) => state.zoomBy);
  const fitPage = useViewStore((state) => state.fitPage);
  const [textEditor, setTextEditor] = useState<unknown>(null);
  const [revisionsOpen, setRevisionsOpen] = useState(false);
  const [setupOpen, setSetupOpen] = useState(false);
  const [frameOpen, setFrameOpen] = useState(false);
  const [printOpen, setPrintOpen] = useState(false);
  const [templateOpen, setTemplateOpen] = useState(false);
  const [shareOpen, setShareOpen] = useState(false);
  const [syllablesOpen, setSyllablesOpen] = useState(false);
  const [libraryOpen, setLibraryOpen] = useState(false);
  const remoteId = useEditorStore((state) => state.remoteId);
  const [itemsUnderPointer, setItemsUnderPointer] = useState<(() => string[]) | null>(null);
  // Nur das abonnieren, was hier gebraucht wird: Beim Tippen ändert sich das
  // Dokument mit jedem Zeichen, die Oberfläche drumherum aber nicht.
  const title = useEditorStore((state) => state.document.meta.title);
  const pageCount = useEditorStore((state) => state.document.pages.length);
  const setTitle = useEditorStore((state) => state.apply);
  const historySteps = useEditorStore((state) => state.past.length);
  const redoSteps = useEditorStore((state) => state.future.length);
  const selectedCount = useSelectionStore((state) => state.ids.length);
  const importFiles = useImageImportStore((state) => state.files);
  const clearImport = useImageImportStore((state) => state.clear);

  // Leere Textfelder verschwinden, sobald man aufhört zu schreiben.
  useEffect(() => watchTextEditing(), []);

  const context = useMemo(
    () => ({
      openHelp: () => setHelpOpen(true),
      openInsertCatalog: setInsertCatalog,
      ...(onSave ? { save: () => void onSave().catch(() => undefined) } : {}),
      ...(onClose ? { closeDocument: onClose } : {}),
      ...(remoteId ? { openRevisions: () => setRevisionsOpen(true) } : {}),
      openPageSetup: () => setSetupOpen(true),
      openFrame: () => setFrameOpen(true),
      openTemplate: () => setTemplateOpen(true),
      openSyllables: () => setSyllablesOpen(true),
      openLibrary: () => setLibraryOpen(true),
      ...(remoteId
        ? {
            openPrintView: () => {
              setPreviewError(null);
              void openPrintPreview(`/?druck=${remoteId}`, onSave).catch((cause: unknown) => {
                setPreviewError(
                  cause instanceof Error ? cause.message : 'Die Vorschau ließ sich nicht öffnen.',
                );
              });
            },
            openPrint: () => setPrintOpen(true),
            openShare: () => setShareOpen(true),
            openBoard: () => {
              // Das Fenster gleich im Klick öffnen (sonst greift der Popup-Blocker) und
              // erst nach dem Speichern auf das Tafelbild lenken: Es zeigt den aktuellen Stand.
              const url = `/board/${remoteId}`;
              const target = window.open('', '_blank');
              if (target) target.opener = null;
              void (onSave?.() ?? Promise.resolve())
                .catch(() => undefined)
                .then(() => {
                  if (target) target.location.href = url;
                  else window.open(url, '_blank', 'noopener');
                });
            },
          }
        : {}),
    }),
    [onClose, onSave, remoteId],
  );

  useKeyboardShortcuts({
    ...context,
    ...(itemsUnderPointer ? { itemsUnderPointer } : {}),
  });

  const onInteractionReady = useCallback(
    (interaction: { itemsUnderPointer(): string[] }) =>
      setItemsUnderPointer(() => interaction.itemsUnderPointer),
    [],
  );

  return (
    <div
      className="editor"
      data-panel={mobilePanel}
      data-history={historySteps}
      data-redo={redoSteps}
      data-selection={selectedCount}
    >
      <div className="editor-top">
        <button
          type="button"
          className="icon-button back-button"
          aria-label="Zur Übersicht"
          title="Zur Übersicht"
          onClick={onClose}
        >
          <ArrowLeftIcon size={20} aria-hidden="true" />
        </button>
        <label className="document-title">
          <span className="visually-hidden">Titel</span>
          <input
            type="text"
            value={title}
            aria-label="Titel"
            onChange={(event) =>
              setTitle('Titel ändern', (draft) => {
                draft.meta.title = event.target.value;
              })
            }
          />
        </label>
        <div className="editor-quick-actions">
          <button
            type="button"
            className="icon-button"
            aria-label="Rückgängig"
            title="Rückgängig (Strg+Z)"
            disabled={historySteps === 0}
            onClick={() => useEditorStore.getState().undo()}
          >
            <ArrowCounterClockwiseIcon size={20} aria-hidden="true" />
          </button>
          <button
            type="button"
            className="icon-button"
            aria-label="Wiederholen"
            title="Wiederholen (Strg+Umschalt+Z)"
            disabled={redoSteps === 0}
            onClick={() => useEditorStore.getState().redo()}
          >
            <ArrowClockwiseIcon size={20} aria-hidden="true" />
          </button>
          <span className="action-divider" />
          {remoteId ? (
            <>
              <button type="button" onClick={() => setShareOpen(true)}>
                <ShareNetworkIcon size={18} aria-hidden="true" /> Teilen
              </button>
              <button type="button" className="primary" onClick={() => setPrintOpen(true)}>
                <PrinterIcon size={18} aria-hidden="true" /> Drucken
              </button>
            </>
          ) : null}
        </div>
        <MenuBar context={context} {...(saveState ? { saveState } : {})} />
      </div>

      <div className="mobile-panel-tabs" aria-label="Editorbereich">
        <button
          type="button"
          aria-pressed={mobilePanel === 'tools'}
          onClick={() => setMobilePanel('tools')}
        >
          <SquaresFourIcon size={18} aria-hidden="true" /> Felder
        </button>
        <button
          type="button"
          aria-pressed={mobilePanel === 'canvas'}
          onClick={() => setMobilePanel('canvas')}
        >
          <CursorClickIcon size={18} aria-hidden="true" /> Arbeitsblatt
        </button>
        <button
          type="button"
          aria-pressed={mobilePanel === 'properties'}
          onClick={() => setMobilePanel('properties')}
        >
          <SlidersHorizontalIcon size={18} aria-hidden="true" /> Eigenschaften
        </button>
      </div>
      <div className="editor-body">
        <div className="canvas-workspace">
          <Canvas
            onInteractionReady={onInteractionReady}
            onTextEditor={setTextEditor}
            onOpenCatalog={setInsertCatalog}
          />
          <PencilCase
            pages={
              <>
                <PagePanel />
                <LayerPanel />
              </>
            }
          />
          <div className="canvas-controls">
            <span>
              {pageCount} {pageCount === 1 ? 'Seite' : 'Seiten'}
            </span>
            <div className="zoom-controls">
              <button
                type="button"
                className="icon-button"
                aria-label="Verkleinern"
                onClick={() => zoomBy(-1)}
              >
                <MinusIcon size={17} aria-hidden="true" />
              </button>
              <output aria-label="Zoom" data-testid="zoom">
                {Math.round(zoom * 100)} %
              </output>
              <button
                type="button"
                className="icon-button"
                aria-label="Vergrößern"
                onClick={() => zoomBy(1)}
              >
                <PlusIcon size={17} aria-hidden="true" />
              </button>
              <span className="action-divider" />
              <button
                type="button"
                className="icon-button"
                aria-label="Seite einpassen"
                title="Seite einpassen"
                onClick={() => fitPage(useEditorStore.getState().document.setup)}
              >
                <CornersOutIcon size={18} aria-hidden="true" />
              </button>
            </div>
          </div>
        </div>

        <aside className="panel panel-right">
          <PropertiesPanel textEditor={textEditor} />
        </aside>
      </div>

      {saveError || previewError ? (
        <p className="save-error" role="alert">
          {saveError || previewError}
        </p>
      ) : null}

      {insertCatalog ? (
        <FieldCatalog
          type={insertCatalog}
          onClose={() => setInsertCatalog(null)}
          onChoose={(options) => {
            insertItem(insertCatalog, options);
            setMobilePanel('canvas');
          }}
        />
      ) : null}
      <HelpDialog open={helpOpen} onClose={() => setHelpOpen(false)} />
      <RevisionDialog
        open={revisionsOpen}
        documentId={remoteId}
        onClose={() => setRevisionsOpen(false)}
      />
      <PageSetupDialog open={setupOpen} onClose={() => setSetupOpen(false)} />
      <FrameDialog open={frameOpen} onClose={() => setFrameOpen(false)} />
      <PrintDialog
        open={printOpen}
        documentId={remoteId}
        {...(onSave ? { onBeforePrint: onSave } : {})}
        onClose={() => setPrintOpen(false)}
      />
      <TemplateDialog
        open={templateOpen}
        document={useEditorStore.getState().document}
        onClose={() => setTemplateOpen(false)}
      />
      <ShareDialog open={shareOpen} documentId={remoteId} onClose={() => setShareOpen(false)} />
      <SyllableDialog open={syllablesOpen} onClose={() => setSyllablesOpen(false)} />
      <LibraryDialog open={libraryOpen} onClose={() => setLibraryOpen(false)} />
      {/* Hineingezogene oder eingefügte Bilder: Lizenz bestätigen, dann einfügen. */}
      <ImageUploadDialog
        open={importFiles.length > 0}
        initialFiles={importFiles}
        onClose={clearImport}
        onUploaded={(assets) => insertUploadedImages(assets, useImageImportStore.getState().at)}
      />
      <ImageEditorDialog />
      {remoteId ? <CollabBar documentId={remoteId} /> : null}
    </div>
  );
}
