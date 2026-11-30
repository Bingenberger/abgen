import { useEffect, useRef } from 'react';
import { arrowStep } from '@abgen/render';
import { COMMANDS, readCommandContext, type CommandContext } from '../commands/commands.js';
import { matchesShortcut } from '../commands/shortcuts.js';
import {
  clipboardSize,
  insertPlainText,
  moveSelectionBy,
  pasteClipboard,
} from '../state/actions.js';
import { useSelectionStore } from '../state/selectionStore.js';
import { useImageImportStore } from '../state/imageImport.js';

const NUDGE: Record<string, { x: number; y: number }> = {
  ArrowLeft: { x: -1, y: 0 },
  ArrowRight: { x: 1, y: 0 },
  ArrowUp: { x: 0, y: -1 },
  ArrowDown: { x: 0, y: 1 },
};

function isTextEntry(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  return (
    target.isContentEditable ||
    ['input', 'textarea', 'select'].includes(target.tagName.toLowerCase())
  );
}

/**
 * Steht in der Zwischenablage des Geräts, nachdem Felder kopiert wurden:
 * „Einfügen“ nimmt dann die Felder des Editors statt eines Textes.
 */
export const CLIPBOARD_MARKER = 'abgen:felder';

/** Wartezeit auf das Einfügen-Ereignis des Browsers, bevor die Felder kommen. */
const PASTE_FALLBACK_MS = 120;

export interface KeyboardOptions extends Partial<CommandContext> {
  /** Felder unter dem Zeiger – für Tab zwischen überlappenden Feldern. */
  itemsUnderPointer?: () => string[];
}

/**
 * Alle Befehle sind auch per Tastatur erreichbar (Phase 1.4). Pfeiltasten
 * verschieben um 1 mm, mit Umschalt um 5 mm.
 */
export function useKeyboardShortcuts(options: KeyboardOptions = {}): void {
  // Die Optionen liegen in einer Ref, damit der Zuhörer nur einmal registriert
  // wird: beim Neuanmelden bei jedem Rendern gingen Tastendrücke verloren,
  // die während eines Ziehvorgangs eintreffen.
  const current = useRef(options);
  current.current = options;

  useEffect(() => {
    let pendingPaste: number | null = null;
    let markClipboard = false;
    const cancelPending = () => {
      if (pendingPaste !== null) window.clearTimeout(pendingPaste);
      pendingPaste = null;
    };
    const ignored = (target: EventTarget | null) =>
      isTextEntry(target) || !!document.querySelector('dialog[open]');

    const handler = (event: KeyboardEvent) => {
      const textEntry = isTextEntry(event.target);
      if (textEntry && event.key !== 'Escape') return;
      // Ein geöffneter Dialog bringt seine eigene Tastaturbedienung mit.
      if (document.querySelector('dialog[open]')) return;
      // Die Eingabetaste gehört einem fokussierten Knopf, Link o. Ä.
      if (
        event.key === 'Enter' &&
        event.target instanceof HTMLElement &&
        event.target !== document.body &&
        !event.target.closest('.canvas')
      ) {
        return;
      }

      const context = readCommandContext(current.current);

      if (event.key === 'Tab' && !event.ctrlKey && !event.metaKey && !event.altKey) {
        const candidates = current.current.itemsUnderPointer?.() ?? [];
        if (candidates.length > 1) {
          event.preventDefault();
          useSelectionStore.getState().cycle(candidates);
          return;
        }
      }

      const nudge = NUDGE[event.key];
      if (nudge && !event.ctrlKey && !event.metaKey && !event.altKey) {
        if (context.selectionCount === 0) return;
        event.preventDefault();
        const step = arrowStep(event.shiftKey);
        moveSelectionBy({ x: nudge.x * step, y: nudge.y * step }, { label: 'Verschieben' });
        return;
      }

      for (const command of COMMANDS) {
        const shortcuts = [command.shortcut, ...(command.aliases ?? [])].filter(
          (entry): entry is string => !!entry,
        );
        if (!shortcuts.some((shortcut) => matchesShortcut(event, shortcut))) continue;
        // Einfügen entscheidet das Einfügen-Ereignis (Text aus einer anderen App
        // oder Felder des Editors). Bleibt es aus, kommen die Felder trotzdem.
        if (command.id === 'edit.paste') {
          cancelPending();
          if (clipboardSize() > 0) {
            pendingPaste = window.setTimeout(() => {
              pendingPaste = null;
              pasteClipboard();
            }, PASTE_FALLBACK_MS);
          }
          return;
        }
        // Nicht verfügbare Befehle überlassen die Taste dem Browser.
        if (!command.enabled(context)) return;
        // Kopieren und Ausschneiden: Das Ereignis des Browsers folgt und
        // markiert die Zwischenablage des Geräts.
        if (command.id === 'edit.copy' || command.id === 'edit.cut') {
          markClipboard = true;
          command.run(context);
          return;
        }
        event.preventDefault();
        command.run(context);
        return;
      }
    };

    const onCopy = (event: ClipboardEvent) => {
      if (!markClipboard || ignored(event.target)) return;
      markClipboard = false;
      event.clipboardData?.setData('text/plain', CLIPBOARD_MARKER);
      event.preventDefault();
    };

    const onPaste = (event: ClipboardEvent) => {
      if (ignored(event.target)) return;
      cancelPending();
      // Bilder aus der Zwischenablage: Lizenz bestätigen, dann in der sichtbaren Mitte.
      const files = event.clipboardData?.files;
      if (files && files.length > 0 && useImageImportStore.getState().request(files)) {
        event.preventDefault();
        return;
      }
      const text = event.clipboardData?.getData('text/plain') ?? '';
      if (text && text !== CLIPBOARD_MARKER) {
        if (insertPlainText(text)) event.preventDefault();
        return;
      }
      if (clipboardSize() > 0) {
        event.preventDefault();
        pasteClipboard();
      }
    };

    window.addEventListener('keydown', handler);
    window.addEventListener('copy', onCopy);
    window.addEventListener('cut', onCopy);
    window.addEventListener('paste', onPaste);
    return () => {
      cancelPending();
      window.removeEventListener('keydown', handler);
      window.removeEventListener('copy', onCopy);
      window.removeEventListener('cut', onCopy);
      window.removeEventListener('paste', onPaste);
    };
  }, []);
}
