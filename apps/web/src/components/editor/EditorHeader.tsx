import type { ReactNode } from 'react';
import {
  ArrowClockwiseIcon,
  ArrowCounterClockwiseIcon,
  CheckCircleIcon,
  CircleIcon,
  CircleNotchIcon,
  DiceFiveIcon,
  PrinterIcon,
  ScribbleLoopIcon,
  ShareNetworkIcon,
  WarningCircleIcon,
} from '@phosphor-icons/react';
import type { CommandContext } from '../../commands/commands.js';
import { useEditorStore } from '../../state/editorStore.js';
import { rerollAllTasks } from '../../state/taskActions.js';
import { setPageSetup } from '../../state/documentActions.js';
import { backend } from '../../backend/index.js';
import { CollabMenu } from './CollabMenu.js';
import { MainMenu } from './MainMenu.js';
import { Logo } from '../Logo.js';

export type SaveState = 'gespeichert' | 'ungespeichert' | 'speichert' | 'fehler';

const SAVE_LABEL: Record<SaveState, string> = {
  gespeichert: 'Gespeichert',
  ungespeichert: 'Nicht gespeichert',
  speichert: 'Speichert …',
  fehler: 'Speichern fehlgeschlagen',
};

export interface EditorHeaderProps {
  context: Partial<CommandContext>;
  saveState?: SaveState | undefined;
  onClose?: (() => void) | undefined;
  onShare?: (() => void) | undefined;
  onPrint?: (() => void) | undefined;
  /** Platz für „Prüfen“ (Rechtschreibung im ganzen Blatt). */
  check?: ReactNode;
  documentId: string | null;
}

/** Eine einzige Kopfzeile für den Editor (ersetzt App-Kopf, Titelzeile und Menüleiste). */
export function EditorHeader({
  context,
  saveState,
  onClose,
  onShare,
  onPrint,
  check,
  documentId,
}: EditorHeaderProps) {
  const title = useEditorStore((state) => state.document.meta.title);
  const apply = useEditorStore((state) => state.apply);
  const historySteps = useEditorStore((state) => state.past.length);
  const redoSteps = useEditorStore((state) => state.future.length);
  const dirty = useEditorStore((state) => state.dirty);
  const handDrawn = useEditorStore((state) => state.document.setup.handDrawn);
  // Nur Aufgaben, die abgen selbst erzeugt, lassen sich neu würfeln.
  const hasTasks = useEditorStore((state) =>
    state.document.pages.some((page) =>
      page.items.some((item) => item.type === 'task' && item.mode === 'generated' && !item.locked),
    ),
  );
  const state: SaveState = saveState ?? (dirty ? 'ungespeichert' : 'gespeichert');

  return (
    <header className="editor-header">
      <button
        type="button"
        className="logo-button"
        aria-label="Zur Übersicht"
        title="Zur Übersicht"
        onClick={onClose}
      >
        <Logo />
      </button>
      <span className="header-slash" aria-hidden="true">
        /
      </span>
      <label className="document-title">
        <span className="visually-hidden">Titel</span>
        <input
          type="text"
          value={title}
          aria-label="Titel"
          onChange={(event) =>
            apply('Titel ändern', (draft) => {
              draft.meta.title = event.target.value;
            })
          }
        />
      </label>
      <span className="save-state" data-state={state} data-testid="save-state" role="status">
        {state === 'speichert' ? (
          <CircleNotchIcon className="spin" size={15} aria-hidden="true" />
        ) : state === 'fehler' ? (
          <WarningCircleIcon size={15} aria-hidden="true" />
        ) : state === 'ungespeichert' ? (
          <CircleIcon size={15} aria-hidden="true" />
        ) : (
          <CheckCircleIcon size={15} aria-hidden="true" />
        )}
        {SAVE_LABEL[state]}
      </span>
      <span className="header-spacer" />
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
      <button
        type="button"
        className="icon-button"
        aria-label="Aufgaben neu würfeln"
        title="Aufgaben neu würfeln (Strg+Alt+Umschalt+W)"
        disabled={!hasTasks}
        onClick={() => rerollAllTasks()}
      >
        <DiceFiveIcon size={20} aria-hidden="true" />
      </button>
      <button
        type="button"
        className="icon-button"
        aria-label="Handgezeichneter Stil"
        title="Handgezeichneter Stil: Kästchen und Rahmen wie von Hand gezogen"
        aria-pressed={handDrawn}
        onClick={() => setPageSetup({ handDrawn: !handDrawn })}
      >
        <ScribbleLoopIcon size={20} aria-hidden="true" />
      </button>
      {check}
      {documentId && backend.capabilities.collaboration ? (
        <CollabMenu documentId={documentId} />
      ) : null}
      {onShare ? (
        <button type="button" className="pill" onClick={onShare}>
          <ShareNetworkIcon size={18} aria-hidden="true" /> Teilen
        </button>
      ) : null}
      {onPrint ? (
        <button type="button" className="primary" onClick={onPrint}>
          <PrinterIcon size={18} aria-hidden="true" /> Drucken
        </button>
      ) : null}
      <MainMenu context={context} />
    </header>
  );
}
