import { useCallback, useEffect, useMemo, useState } from 'react';
import { openPrintPreview } from '../api/printPreview.js';
import { FieldCatalog, type CatalogType } from '../components/choices/FieldCatalog.js';
import { insertItem, watchTextEditing } from '../state/actions.js';
import { Canvas } from '../components/Canvas.js';
import { RevisionDialog } from '../components/RevisionDialog.js';
import { FrameDialog } from '../components/FrameDialog.js';
import { PageSetupDialog } from '../components/PageSetupDialog.js';
import { PrintDialog } from '../components/PrintDialog.js';
import { ShareDialog } from '../components/ShareDialog.js';
import { boardUrl } from '../addresses.js';
import { backend } from '../backend/index.js';
import { downloadDocument } from '../api/exportDocument.js';
import { TemplateDialog } from '../components/TemplateDialog.js';
import { SyllableDialog } from '../components/SyllableDialog.js';
import { TextLibraryDialog } from '../components/texts/TextLibraryDialog.js';
import { WordListWorkshop } from '../components/wordlists/WordListWorkshop.js';
import { ImageUploadDialog } from '../components/ImageUploadDialog.js';
import { ImageEditorDialog } from '../components/ImageEditor.js';
import { insertUploadedImages, useImageImportStore } from '../state/imageImport.js';
import { CanvasCorners } from '../components/editor/CanvasCorners.js';
import { EditorHeader } from '../components/editor/EditorHeader.js';
import { HelpDialog } from '../components/HelpDialog.js';
import { PagesPanel, PinnedPages } from '../components/editor/PagesPanel.js';
import { SettingsDrawer } from '../components/editor/SettingsDrawer.js';
import { FieldCard } from '../components/editor/FieldCard.js';
import { SpellcheckList } from '../components/editor/SpellcheckList.js';
import { PencilCase } from '../components/editor/PencilCase.js';
import { useKeyboardShortcuts } from '../hooks/useKeyboardShortcuts.js';
import { useEditorStore } from '../state/editorStore.js';
import { useSelectionStore } from '../state/selectionStore.js';
import { useUiStore } from '../state/uiStore.js';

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
  const [textEditor, setTextEditor] = useState<unknown>(null);
  const [revisionsOpen, setRevisionsOpen] = useState(false);
  const [setupOpen, setSetupOpen] = useState(false);
  const [frameOpen, setFrameOpen] = useState(false);
  const [printOpen, setPrintOpen] = useState(false);
  const [templateOpen, setTemplateOpen] = useState(false);
  const [shareOpen, setShareOpen] = useState(false);
  const [syllablesOpen, setSyllablesOpen] = useState(false);
  const [libraryOpen, setLibraryOpen] = useState(false);
  const [wordListsOpen, setWordListsOpen] = useState(false);
  const remoteId = useEditorStore((state) => state.remoteId);
  const [itemsUnderPointer, setItemsUnderPointer] = useState<(() => string[]) | null>(null);
  // Nur das abonnieren, was hier gebraucht wird: Beim Tippen ändert sich das
  // Dokument mit jedem Zeichen, die Oberfläche drumherum aber nicht.
  const historySteps = useEditorStore((state) => state.past.length);
  const redoSteps = useEditorStore((state) => state.future.length);
  const selectedCount = useSelectionStore((state) => state.ids.length);
  const settingsOpen = useUiStore((state) => state.settingsOpen);
  const pagesPinned = useUiStore((state) => state.pagesPinned);
  const drawerVisible = settingsOpen && selectedCount > 0;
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
      ...(remoteId && backend.capabilities.revisions
        ? { openRevisions: () => setRevisionsOpen(true) }
        : {}),
      openPageSetup: () => setSetupOpen(true),
      openFrame: () => setFrameOpen(true),
      openTemplate: () => setTemplateOpen(true),
      openSyllables: () => setSyllablesOpen(true),
      openLibrary: () => setLibraryOpen(true),
      openWordLists: () => setWordListsOpen(true),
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
            exportFile: () => {
              setPreviewError(null);
              void downloadDocument(remoteId, onSave).catch((cause: unknown) => {
                setPreviewError(cause instanceof Error ? cause.message : 'Export fehlgeschlagen.');
              });
            },
            openBoard: () => {
              // Das Fenster gleich im Klick öffnen (sonst greift der Popup-Blocker) und
              // erst nach dem Speichern auf das Tafelbild lenken: Es zeigt den aktuellen Stand.
              const url = boardUrl(remoteId);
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
      data-history={historySteps}
      data-redo={redoSteps}
      data-selection={selectedCount}
      // Für das Layout (statt :has(), das WebKit bei jeder Änderung teuer prüft).
      data-drawer={drawerVisible ? 'open' : 'closed'}
      data-pages={pagesPinned ? 'pinned' : 'free'}
    >
      <EditorHeader
        context={context}
        saveState={saveState}
        onClose={onClose}
        documentId={remoteId}
        check={<SpellcheckList context={context} />}
        {...(remoteId
          ? { onShare: () => setShareOpen(true), onPrint: () => setPrintOpen(true) }
          : {})}
      />
      <div className="editor-body">
        <div className="canvas-workspace">
          <Canvas
            onInteractionReady={onInteractionReady}
            onTextEditor={setTextEditor}
            onOpenCatalog={setInsertCatalog}
          />
          <PencilCase pages={<PagesPanel context={context} />} />
          <PinnedPages context={context} />
          <CanvasCorners />
          <FieldCard textEditor={textEditor} />
        </div>

        <SettingsDrawer />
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
      <ShareDialog
        open={shareOpen}
        documentId={remoteId}
        onClose={() => setShareOpen(false)}
        {...(onSave ? { onBeforeExport: onSave } : {})}
      />
      <SyllableDialog open={syllablesOpen} onClose={() => setSyllablesOpen(false)} />
      <TextLibraryDialog open={libraryOpen} onClose={() => setLibraryOpen(false)} />
      <WordListWorkshop open={wordListsOpen} onClose={() => setWordListsOpen(false)} />
      {/* Hineingezogene oder eingefügte Bilder: Lizenz bestätigen, dann einfügen. */}
      <ImageUploadDialog
        open={importFiles.length > 0}
        initialFiles={importFiles}
        onClose={clearImport}
        onUploaded={(assets) => insertUploadedImages(assets, useImageImportStore.getState().at)}
      />
      <ImageEditorDialog />
    </div>
  );
}
