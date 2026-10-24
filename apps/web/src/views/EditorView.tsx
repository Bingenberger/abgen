import { useCallback, useMemo, useState } from 'react';
import { Canvas } from '../components/Canvas.js';
import { HelpDialog } from '../components/HelpDialog.js';
import { LayerPanel } from '../components/LayerPanel.js';
import { MenuBar } from '../components/MenuBar.js';
import { PagePanel } from '../components/PagePanel.js';
import { PropertiesPanel } from '../components/PropertiesPanel.js';
import { useKeyboardShortcuts } from '../hooks/useKeyboardShortcuts.js';
import { useEditorStore } from '../state/editorStore.js';

export interface EditorViewProps {
  /** Speichern wird von der Dokumentverwaltung bereitgestellt (Phase 1.7). */
  onSave?: () => void;
}

/** Editor-Kern: Menü, Seiten- und Ebenenliste, Zeichenfläche, Eigenschaften. */
export function EditorView({ onSave }: EditorViewProps) {
  const [helpOpen, setHelpOpen] = useState(false);
  const [itemsUnderPointer, setItemsUnderPointer] = useState<(() => string[]) | null>(null);
  const title = useEditorStore((state) => state.document.meta.title);
  const setTitle = useEditorStore((state) => state.apply);
  const historySteps = useEditorStore((state) => state.past.length);
  const redoSteps = useEditorStore((state) => state.future.length);

  const context = useMemo(
    () => ({
      openHelp: () => setHelpOpen(true),
      ...(onSave ? { save: onSave } : {}),
    }),
    [onSave],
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
    <div className="editor" data-history={historySteps} data-redo={redoSteps}>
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
        <MenuBar context={context} />
      </div>

      <div className="editor-body">
        <aside className="panel panel-left">
          <PagePanel />
          <LayerPanel />
        </aside>

        <Canvas onInteractionReady={onInteractionReady} />

        <aside className="panel panel-right">
          <PropertiesPanel />
        </aside>
      </div>

      <HelpDialog open={helpOpen} onClose={() => setHelpOpen(false)} />
    </div>
  );
}
