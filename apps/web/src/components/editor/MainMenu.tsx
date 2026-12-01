import { useEffect, useRef, useState } from 'react';
import { ListIcon } from '@phosphor-icons/react';
import {
  COMMAND_GROUP_LABEL,
  commandsByGroup,
  readCommandContext,
  type CommandContext,
} from '../../commands/commands.js';
import { MAIN_MENU_GROUPS } from '../../commands/menu.js';
import { formatShortcut } from '../../commands/shortcuts.js';
import { useEditorStore } from '../../state/editorStore.js';
import { useSelectionStore } from '../../state/selectionStore.js';

/** ☰-Menü: alle Befehle außer „Einfügen“ (das steckt im Federmäppchen). */
export function MainMenu({ context: extra }: { context: Partial<CommandContext> }) {
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement | null>(null);
  const button = useRef<HTMLButtonElement | null>(null);
  // Verfügbarkeit der Befehle hängt hiervon ab: bei Änderung neu zeichnen.
  useSelectionStore((state) => state.ids.length);
  useEditorStore((state) => state.past.length);
  useEditorStore((state) => state.future.length);
  useEditorStore((state) => state.document.pages.length);

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      event.preventDefault();
      event.stopImmediatePropagation();
      setOpen(false);
      button.current?.focus();
    };
    const onPointer = (event: PointerEvent) => {
      if (!root.current?.contains(event.target as Node)) setOpen(false);
    };
    window.addEventListener('keydown', onKey, true);
    window.addEventListener('pointerdown', onPointer);
    return () => {
      window.removeEventListener('keydown', onKey, true);
      window.removeEventListener('pointerdown', onPointer);
    };
  }, [open]);

  const context = readCommandContext(extra);

  return (
    <div className="main-menu" ref={root}>
      <button
        ref={button}
        type="button"
        className="icon-button"
        aria-label="Menü"
        title="Menü"
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen((value) => !value)}
      >
        <ListIcon size={20} aria-hidden="true" />
      </button>
      {open ? (
        <div className="main-menu-panel" role="menu" aria-label="Menü">
          {MAIN_MENU_GROUPS.map((group) => (
            <div
              key={group}
              className="main-menu-group"
              role="group"
              aria-labelledby={`menu-${group}`}
            >
              <h3 id={`menu-${group}`}>{COMMAND_GROUP_LABEL[group]}</h3>
              {commandsByGroup(group).map((command) => (
                <button
                  key={command.id}
                  type="button"
                  role="menuitem"
                  disabled={!command.enabled(context)}
                  onClick={() => {
                    setOpen(false);
                    command.run(context);
                  }}
                >
                  <span>{command.label}</span>
                  {command.shortcut ? <kbd>{formatShortcut(command.shortcut)}</kbd> : null}
                </button>
              ))}
            </div>
          ))}
        </div>
      ) : null}
    </div>
  );
}
