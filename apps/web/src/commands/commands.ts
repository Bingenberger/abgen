import { regenerateTask, rerollAllTasks } from '../state/taskActions.js';
import {
  addPage,
  alignSelection,
  clipboardSize,
  copySelection,
  cutSelection,
  deleteSelection,
  distributeSelection,
  duplicateSelection,
  groupSelection,
  insertItem,
  matchSizeSelection,
  orderSelection,
  pasteClipboard,
  removePage,
  toggleLockSelection,
  ungroupSelection,
} from '../state/actions.js';
import { setPageSetup } from '../state/documentActions.js';
import { useEditorStore } from '../state/editorStore.js';
import { useSelectionStore } from '../state/selectionStore.js';
import { useViewStore } from '../state/viewStore.js';
import type { Capabilities } from '../backend/types.js';

export type CommandGroup =
  'datei' | 'bearbeiten' | 'einfuegen' | 'anordnen' | 'ausrichten' | 'ansicht' | 'hilfe';

export const COMMAND_GROUP_LABEL: Record<CommandGroup, string> = {
  datei: 'Datei',
  bearbeiten: 'Bearbeiten',
  einfuegen: 'Einfügen',
  anordnen: 'Anordnen',
  ausrichten: 'Ausrichten und verteilen',
  ansicht: 'Ansicht',
  hilfe: 'Hilfe',
};

export interface CommandContext {
  selectionCount: number;
  canUndo: boolean;
  canRedo: boolean;
  clipboard: number;
  pageCount: number;
  /** Wird vom Editor gesetzt, z. B. um die Hilfe zu öffnen. */
  openHelp?: () => void;
  openInsertCatalog?: (type: 'shape' | 'task' | 'grid') => void;
  save?: () => void;
  openRevisions?: () => void;
  closeDocument?: () => void;
  openPageSetup?: () => void;
  openFrame?: () => void;
  openPrintView?: () => void;
  /** Phase 4: Druckdialog, Vorlagen und Teilen. */
  openPrint?: () => void;
  openTemplate?: () => void;
  openShare?: () => void;
  /** Blatt als .ablatt herunterladen (vorher speichern). */
  exportFile?: () => void;
  /** Tafelbild des gespeicherten Blatts in einem neuen Fenster. */
  openBoard?: () => void;
  /** Phase 5.1: Dialog „Silbentrennung korrigieren“. */
  openSyllables?: () => void;
  /** Textbibliothek (Lese-, Abschreib- und Grammatiktexte). */
  openLibrary?: () => void;
  openWordLists?: () => void;
}

export interface Command {
  id: string;
  label: string;
  group: CommandGroup;
  /** Angezeigtes Kürzel. */
  shortcut?: string;
  /**
   * Weitere Kürzel für dasselbe Befehl. Für den Zoom liegt das angezeigte
   * Kürzel auf den Zifferntasten ohne Strg, weil Browser Strg+Ziffer und
   * Strg+Plus für ihren eigenen Zoom abfangen.
   */
  aliases?: string[];
  /** Im Kontextmenü der Zeichenfläche anzeigen. */
  context?: boolean;
  /** Nur in Fassungen mit dieser Fähigkeit (z. B. Fassungen nur mit Server). */
  requires?: keyof Capabilities;
  enabled(context: CommandContext): boolean;
  run(context: CommandContext): void;
}

const always = () => true;
const hasSelection = (context: CommandContext) => context.selectionCount > 0;

/** Einzeln gewähltes, nicht gesperrtes Textfeld, in dem gerade nicht geschrieben wird. */
function writableSelection(): string | null {
  const { ids, pageIndex, editingId } = useSelectionStore.getState();
  if (ids.length !== 1 || editingId) return null;
  const item = useEditorStore
    .getState()
    .document.pages[pageIndex]?.items.find((candidate) => candidate.id === ids[0]);
  if (!item || item.locked) return null;
  return item.type === 'text' || item.type === 'bubble' ? item.id : null;
}
const hasMultiple = (context: CommandContext) => context.selectionCount > 1;
const hasThree = (context: CommandContext) => context.selectionCount > 2;

export const COMMANDS: Command[] = [
  // --- Datei ---
  {
    id: 'file.save',
    label: 'Speichern',
    group: 'datei',
    shortcut: 'Mod+S',
    enabled: (context) => !!context.save,
    run: (context) => context.save?.(),
  },

  {
    id: 'file.pageSetup',
    label: 'Seiteneinrichtung …',
    group: 'datei',
    enabled: (context) => !!context.openPageSetup,
    run: (context) => context.openPageSetup?.(),
  },
  {
    id: 'file.handDrawn',
    label: 'Handgezeichneter Stil ein / aus',
    group: 'datei',
    enabled: always,
    run: () => setPageSetup({ handDrawn: !useEditorStore.getState().document.setup.handDrawn }),
  },
  {
    id: 'file.frame',
    label: 'Seitenrahmen …',
    group: 'datei',
    enabled: (context) => !!context.openFrame,
    run: (context) => context.openFrame?.(),
  },
  {
    id: 'file.printDialog',
    label: 'Drucken …',
    group: 'datei',
    shortcut: 'Mod+P',
    enabled: (context) => !!context.openPrint,
    run: (context) => context.openPrint?.(),
  },
  {
    id: 'file.print',
    label: 'Druckansicht öffnen',
    group: 'datei',
    enabled: (context) => !!context.openPrintView,
    run: (context) => context.openPrintView?.(),
  },
  {
    id: 'insert.wordlists',
    label: 'Wortlisten …',
    group: 'einfuegen',
    enabled: (context) => !!context.openWordLists,
    run: (context) => context.openWordLists?.(),
  },
  {
    id: 'insert.library',
    label: 'Texte …',
    group: 'einfuegen',
    enabled: (context) => !!context.openLibrary,
    run: (context) => context.openLibrary?.(),
  },
  {
    id: 'file.template',
    label: 'Als Vorlage speichern …',
    group: 'datei',
    enabled: (context) => !!context.openTemplate,
    run: (context) => context.openTemplate?.(),
  },
  {
    id: 'file.share',
    label: 'Teilen und Austauschen …',
    group: 'datei',
    enabled: (context) => !!context.openShare,
    run: (context) => context.openShare?.(),
  },
  {
    id: 'file.export',
    label: 'Als Datei herunterladen (.ablatt)',
    group: 'datei',
    enabled: (context) => !!context.exportFile,
    run: (context) => context.exportFile?.(),
  },
  {
    id: 'file.board',
    label: 'Tafelbild öffnen',
    group: 'datei',
    enabled: (context) => !!context.openBoard,
    run: (context) => context.openBoard?.(),
  },
  {
    id: 'edit.syllables',
    label: 'Silbentrennung korrigieren …',
    group: 'bearbeiten',
    shortcut: 'Mod+Alt+S',
    context: true,
    enabled: (context) => !!context.openSyllables,
    run: (context) => context.openSyllables?.(),
  },
  {
    id: 'file.revisions',
    label: 'Fassungen …',
    group: 'datei',
    requires: 'revisions',
    enabled: (context) => !!context.openRevisions,
    run: (context) => context.openRevisions?.(),
  },
  {
    id: 'file.close',
    label: 'Zur Übersicht',
    group: 'datei',
    enabled: (context) => !!context.closeDocument,
    run: (context) => context.closeDocument?.(),
  },

  // --- Bearbeiten ---
  {
    id: 'edit.undo',
    label: 'Rückgängig',
    group: 'bearbeiten',
    shortcut: 'Mod+Z',
    enabled: (context) => context.canUndo,
    run: () => useEditorStore.getState().undo(),
  },
  {
    id: 'edit.redo',
    label: 'Wiederherstellen',
    group: 'bearbeiten',
    shortcut: 'Mod+Shift+Z',
    enabled: (context) => context.canRedo,
    run: () => useEditorStore.getState().redo(),
  },
  {
    id: 'edit.cut',
    label: 'Ausschneiden',
    group: 'bearbeiten',
    shortcut: 'Mod+X',
    context: true,
    enabled: hasSelection,
    run: () => cutSelection(),
  },
  {
    id: 'edit.copy',
    label: 'Kopieren',
    group: 'bearbeiten',
    shortcut: 'Mod+C',
    context: true,
    enabled: hasSelection,
    run: () => copySelection(),
  },
  {
    id: 'edit.paste',
    label: 'Einfügen',
    group: 'bearbeiten',
    shortcut: 'Mod+V',
    context: true,
    enabled: (context) => context.clipboard > 0,
    run: () => pasteClipboard(),
  },
  {
    id: 'edit.duplicate',
    label: 'Duplizieren',
    group: 'bearbeiten',
    shortcut: 'Mod+D',
    context: true,
    enabled: hasSelection,
    run: () => duplicateSelection(),
  },
  {
    id: 'edit.delete',
    label: 'Löschen',
    group: 'bearbeiten',
    shortcut: 'Delete',
    context: true,
    enabled: hasSelection,
    run: () => deleteSelection(),
  },
  {
    id: 'edit.selectAll',
    label: 'Alles auswählen',
    group: 'bearbeiten',
    shortcut: 'Mod+A',
    enabled: always,
    run: () => {
      const { document } = useEditorStore.getState();
      const { pageIndex, select } = useSelectionStore.getState();
      select((document.pages[pageIndex]?.items ?? []).map((item) => item.id));
    },
  },
  {
    id: 'edit.deselect',
    label: 'Auswahl aufheben',
    context: true,
    group: 'bearbeiten',
    shortcut: 'Escape',
    enabled: hasSelection,
    run: () => useSelectionStore.getState().clear(),
  },
  {
    id: 'edit.lock',
    label: 'Sperren / entsperren',
    group: 'bearbeiten',
    shortcut: 'Mod+L',
    context: true,
    enabled: hasSelection,
    run: () => toggleLockSelection(),
  },

  {
    id: 'edit.writeText',
    label: 'Text schreiben',
    group: 'bearbeiten',
    shortcut: 'Enter',
    context: true,
    enabled: () => writableSelection() !== null,
    run: () => {
      const id = writableSelection();
      if (id) useSelectionStore.getState().startEditing(id);
    },
  },

  // --- Einfügen ---
  {
    id: 'insert.text',
    label: 'Text',
    group: 'einfuegen',
    shortcut: 'Mod+Shift+T',
    context: true,
    enabled: always,
    run: () => insertItem('text'),
  },
  {
    id: 'insert.bubble',
    label: 'Sprechblase',
    group: 'einfuegen',
    shortcut: 'Mod+Shift+B',
    enabled: always,
    run: () => insertItem('bubble'),
  },
  {
    id: 'insert.linedText',
    label: 'Lineatur',
    group: 'einfuegen',
    shortcut: 'Mod+Shift+I',
    enabled: always,
    run: () => insertItem('linedText'),
  },
  {
    id: 'insert.grid',
    label: 'Karofeld',
    group: 'einfuegen',
    shortcut: 'Mod+Shift+Q',
    enabled: always,
    run: (context) =>
      context.openInsertCatalog ? context.openInsertCatalog('grid') : insertItem('grid'),
  },
  {
    id: 'insert.table',
    label: 'Tabelle',
    group: 'einfuegen',
    shortcut: 'Mod+Shift+A',
    enabled: always,
    run: () => insertItem('table'),
  },
  {
    id: 'insert.shape',
    label: 'Form',
    group: 'einfuegen',
    shortcut: 'Mod+Shift+F',
    context: true,
    enabled: always,
    run: (context) =>
      context.openInsertCatalog ? context.openInsertCatalog('shape') : insertItem('shape'),
  },
  {
    id: 'insert.task',
    label: 'Aufgabe',
    group: 'einfuegen',
    shortcut: 'Mod+Shift+R',
    context: true,
    enabled: always,
    run: (context) =>
      context.openInsertCatalog ? context.openInsertCatalog('task') : insertItem('task'),
  },
  {
    id: 'insert.numbering',
    label: 'Nummer',
    group: 'einfuegen',
    shortcut: 'Mod+Shift+M',
    enabled: always,
    run: () => insertItem('numbering'),
  },
  {
    id: 'task.reroll',
    label: 'Aufgabe neu würfeln',
    group: 'bearbeiten',
    shortcut: 'Mod+Alt+W',
    context: true,
    enabled: (context) => context.selectionCount > 0,
    run: () => {
      for (const id of useSelectionStore.getState().ids) regenerateTask(id, { reroll: true });
    },
  },
  {
    id: 'task.rerollSheet',
    label: 'Blatt neu würfeln',
    group: 'bearbeiten',
    shortcut: 'Mod+Alt+Shift+W',
    context: true,
    enabled: always,
    run: () => rerollAllTasks(),
  },
  {
    id: 'insert.page',
    label: 'Seite hinzufügen',
    group: 'einfuegen',
    enabled: always,
    run: () => addPage(),
  },
  {
    id: 'insert.removePage',
    label: 'Seite löschen',
    group: 'einfuegen',
    enabled: (context) => context.pageCount > 1,
    run: () => removePage(useSelectionStore.getState().pageIndex),
  },

  // --- Anordnen ---
  {
    id: 'arrange.front',
    label: 'Ganz nach vorne',
    group: 'anordnen',
    shortcut: 'Mod+Shift+ArrowUp',
    context: true,
    enabled: hasSelection,
    run: () => orderSelection('front'),
  },
  {
    id: 'arrange.forward',
    label: 'Nach vorne',
    group: 'anordnen',
    shortcut: 'Mod+ArrowUp',
    context: true,
    enabled: hasSelection,
    run: () => orderSelection('forward'),
  },
  {
    id: 'arrange.backward',
    label: 'Nach hinten',
    group: 'anordnen',
    shortcut: 'Mod+ArrowDown',
    context: true,
    enabled: hasSelection,
    run: () => orderSelection('backward'),
  },
  {
    id: 'arrange.back',
    label: 'Ganz nach hinten',
    group: 'anordnen',
    shortcut: 'Mod+Shift+ArrowDown',
    context: true,
    enabled: hasSelection,
    run: () => orderSelection('back'),
  },
  {
    id: 'arrange.group',
    label: 'Gruppieren',
    group: 'anordnen',
    shortcut: 'Mod+G',
    context: true,
    enabled: hasMultiple,
    run: () => groupSelection(),
  },
  {
    id: 'arrange.ungroup',
    label: 'Gruppierung aufheben',
    group: 'anordnen',
    shortcut: 'Mod+Shift+G',
    context: true,
    enabled: hasSelection,
    run: () => ungroupSelection(),
  },

  // --- Ausrichten und verteilen ---
  {
    id: 'align.left',
    label: 'Links ausrichten',
    group: 'ausrichten',
    shortcut: 'Mod+Alt+ArrowLeft',
    context: true,
    enabled: hasMultiple,
    run: () => alignSelection('left'),
  },
  {
    id: 'align.hcenter',
    label: 'Waagerecht zentrieren',
    group: 'ausrichten',
    shortcut: 'Mod+Alt+H',
    context: true,
    enabled: hasMultiple,
    run: () => alignSelection('hcenter'),
  },
  {
    id: 'align.right',
    label: 'Rechts ausrichten',
    group: 'ausrichten',
    shortcut: 'Mod+Alt+ArrowRight',
    context: true,
    enabled: hasMultiple,
    run: () => alignSelection('right'),
  },
  {
    id: 'align.top',
    label: 'Oben ausrichten',
    group: 'ausrichten',
    shortcut: 'Mod+Alt+ArrowUp',
    context: true,
    enabled: hasMultiple,
    run: () => alignSelection('top'),
  },
  {
    id: 'align.vcenter',
    label: 'Senkrecht zentrieren',
    group: 'ausrichten',
    shortcut: 'Mod+Alt+V',
    context: true,
    enabled: hasMultiple,
    run: () => alignSelection('vcenter'),
  },
  {
    id: 'align.bottom',
    label: 'Unten ausrichten',
    group: 'ausrichten',
    shortcut: 'Mod+Alt+ArrowDown',
    context: true,
    enabled: hasMultiple,
    run: () => alignSelection('bottom'),
  },
  {
    id: 'align.distributeX',
    label: 'Waagerecht verteilen',
    group: 'ausrichten',
    shortcut: 'Mod+Shift+H',
    context: true,
    enabled: hasThree,
    run: () => distributeSelection('x'),
  },
  {
    id: 'align.distributeY',
    label: 'Senkrecht verteilen',
    group: 'ausrichten',
    shortcut: 'Mod+Shift+V',
    context: true,
    enabled: hasThree,
    run: () => distributeSelection('y'),
  },
  {
    id: 'align.matchWidth',
    label: 'Breite angleichen',
    group: 'ausrichten',
    shortcut: 'Mod+Alt+1',
    context: true,
    enabled: hasMultiple,
    run: () => matchSizeSelection('width'),
  },
  {
    id: 'align.matchHeight',
    label: 'Höhe angleichen',
    group: 'ausrichten',
    shortcut: 'Mod+Alt+2',
    context: true,
    enabled: hasMultiple,
    run: () => matchSizeSelection('height'),
  },
  {
    id: 'align.matchBoth',
    label: 'Größe angleichen',
    group: 'ausrichten',
    shortcut: 'Mod+Alt+3',
    context: true,
    enabled: hasMultiple,
    run: () => matchSizeSelection('both'),
  },

  // --- Ansicht ---
  {
    id: 'view.zoomIn',
    label: 'Vergrößern',
    group: 'ansicht',
    shortcut: '+',
    aliases: ['Mod++'],
    enabled: always,
    run: () => useViewStore.getState().zoomBy(1),
  },
  {
    id: 'view.zoomOut',
    label: 'Verkleinern',
    group: 'ansicht',
    shortcut: '-',
    aliases: ['Mod+-'],
    enabled: always,
    run: () => useViewStore.getState().zoomBy(-1),
  },
  {
    id: 'view.zoom100',
    label: 'Originalgröße (100 %)',
    group: 'ansicht',
    shortcut: '0',
    aliases: ['Mod+0'],
    enabled: always,
    run: () => useViewStore.getState().setZoom(1),
  },
  {
    id: 'view.fitPage',
    label: 'Seite einpassen',
    group: 'ansicht',
    shortcut: '9',
    aliases: ['Mod+9'],
    enabled: always,
    run: () => useViewStore.getState().fitPage(useEditorStore.getState().document.setup),
  },
  {
    id: 'view.toggleSnap',
    label: 'Einrasten ein / aus',
    group: 'ansicht',
    shortcut: 'Mod+Shift+E',
    enabled: always,
    run: () => useViewStore.getState().toggleSnap(),
  },
  {
    id: 'view.toggleLineatureSnap',
    label: 'An Lineatur einrasten ein / aus',
    group: 'ansicht',
    enabled: always,
    run: () => {
      const view = useViewStore.getState();
      view.setSnap({ lineature: !view.snap.lineature });
    },
  },
  {
    id: 'view.toggleGrid',
    label: 'Raster ein / aus',
    group: 'ansicht',
    shortcut: 'Mod+Shift+K',
    enabled: always,
    run: () => {
      const view = useViewStore.getState();
      view.setGrid({ visible: !view.showGrid, snap: !view.showGrid });
    },
  },
  {
    id: 'view.toggleGuides',
    label: 'Layoutlinien ein / aus',
    group: 'ansicht',
    shortcut: 'Mod+Shift+L',
    enabled: always,
    run: () => useViewStore.getState().toggleGuides(),
  },

  // --- Hilfe ---
  {
    id: 'help.shortcuts',
    label: 'Tastenkürzel anzeigen',
    group: 'hilfe',
    shortcut: 'F1',
    enabled: (context) => !!context.openHelp,
    run: (context) => context.openHelp?.(),
  },
];

export function commandById(id: string): Command | undefined {
  return COMMANDS.find((command) => command.id === id);
}

export function commandsByGroup(group: CommandGroup): Command[] {
  return COMMANDS.filter((command) => command.group === group);
}

export function contextMenuCommands(): Command[] {
  return COMMANDS.filter((command) => command.context);
}

/** Zustand für die Freigabe der Befehle aus den Stores lesen. */
export function readCommandContext(extra: Partial<CommandContext> = {}): CommandContext {
  const editor = useEditorStore.getState();
  const selection = useSelectionStore.getState();
  return {
    selectionCount: selection.ids.length,
    canUndo: editor.past.length > 0,
    canRedo: editor.future.length > 0,
    clipboard: clipboardSize(),
    pageCount: editor.document.pages.length,
    ...extra,
  };
}

/** Befehle, die es in dieser Fassung gibt. */
export function availableCommands(capabilities: Capabilities): Command[] {
  return COMMANDS.filter((command) => !command.requires || capabilities[command.requires]);
}
