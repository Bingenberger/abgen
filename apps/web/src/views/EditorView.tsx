import { useCallback, useMemo, useState } from 'react';
import { Canvas } from '../components/Canvas.js';
import { RevisionDialog } from '../components/RevisionDialog.js';
import { FrameDialog } from '../components/FrameDialog.js';
import { PageSetupDialog } from '../components/PageSetupDialog.js';
import { PrintDialog } from '../components/PrintDialog.js';
import { ShareDialog } from '../components/ShareDialog.js';
import { TemplateDialog } from '../components/TemplateDialog.js';
import { SyllableDialog } from '../components/SyllableDialog.js';
import { LibraryDialog } from '../components/LibraryDialog.js';
import { CollabBar } from '../components/CollabBar.js';
import { HelpDialog } from '../components/HelpDialog.js';
import { LayerPanel } from '../components/LayerPanel.js';
import { MenuBar } from '../components/MenuBar.js';
import { PagePanel } from '../components/PagePanel.js';
import { PropertiesPanel } from '../components/PropertiesPanel.js';
import { Toolbar } from '../components/Toolbar.js';
import { useKeyboardShortcuts } from '../hooks/useKeyboardShortcuts.js';
import { useEditorStore } from '../state/editorStore.js';
import { useSelectionStore } from '../state/selectionStore.js';

export interface EditorViewProps {
  /** Speichern wird von der Dokumentverwaltung bereitgestellt (Phase 1.7). */
  onSave?: () => void;
  /** Zurück zur Dokumentliste. */
  onClose?: () => void;
  saveState?: 'gespeichert' | 'ungespeichert' | 'speichert' | 'fehler';
  saveError?: string | null;
}

/** Editor-Kern: Menü, Seiten- und Ebenenliste, Zeichenfläche, Eigenschaften. */
export function EditorView({ onSave, onClose, saveState, saveError }: EditorViewProps) {
  const [helpOpen, setHelpOpen] = useState(false);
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
  const document_ = useEditorStore((state) => state.document);
  const title = document_.meta.title;
  const setTitle = useEditorStore((state) => state.apply);
  const historySteps = useEditorStore((state) => state.past.length);
  const redoSteps = useEditorStore((state) => state.future.length);
  const selectedCount = useSelectionStore((state) => state.ids.length);

  const context = useMemo(
    () => ({
      openHelp: () => setHelpOpen(true),
      ...(onSave ? { save: onSave } : {}),
      ...(onClose ? { closeDocument: onClose } : {}),
      ...(remoteId ? { openRevisions: () => setRevisionsOpen(true) } : {}),
      openPageSetup: () => setSetupOpen(true),
      openFrame: () => setFrameOpen(true),
      openTemplate: () => setTemplateOpen(true),
      openSyllables: () => setSyllablesOpen(true),
      openLibrary: () => setLibraryOpen(true),
      ...(remoteId
        ? {
            openPrintView: () => window.open(`/?druck=${remoteId}`, '_blank', 'noopener'),
            openPrint: () => setPrintOpen(true),
            openShare: () => setShareOpen(true),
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
    >
      <div className="editor-top">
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
        <MenuBar context={context} {...(saveState ? { saveState } : {})} />
      </div>

      <div className="editor-body">
        <aside className="panel panel-left">
          <Toolbar />
          <PagePanel />
          <LayerPanel />
        </aside>

        <Canvas onInteractionReady={onInteractionReady} onTextEditor={setTextEditor} />

        <aside className="panel panel-right">
          <PropertiesPanel textEditor={textEditor} />
        </aside>
      </div>

      {saveError ? (
        <p className="save-error" role="alert">
          {saveError}
        </p>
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
        document={document_}
        onClose={() => setTemplateOpen(false)}
      />
      <ShareDialog open={shareOpen} documentId={remoteId} onClose={() => setShareOpen(false)} />
      <SyllableDialog open={syllablesOpen} onClose={() => setSyllablesOpen(false)} />
      <LibraryDialog open={libraryOpen} onClose={() => setLibraryOpen(false)} />
      {remoteId ? <CollabBar documentId={remoteId} /> : null}
    </div>
  );
}
