import { useEffect, useRef } from 'react';
import { arrowStep } from '@abgen/render';
import { COMMANDS, readCommandContext, type CommandContext } from '../commands/commands.js';
import { matchesShortcut } from '../commands/shortcuts.js';
import { moveSelectionBy } from '../state/actions.js';
import { useSelectionStore } from '../state/selectionStore.js';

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
    const handler = (event: KeyboardEvent) => {
      const textEntry = isTextEntry(event.target);
      if (textEntry && event.key !== 'Escape') return;
      // Ein geöffneter Dialog bringt seine eigene Tastaturbedienung mit.
      if (document.querySelector('dialog[open]')) return;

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
        // Nicht verfügbare Befehle überlassen die Taste dem Browser.
        if (!command.enabled(context)) return;
        event.preventDefault();
        command.run(context);
        return;
      }
    };

    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, []);
}
