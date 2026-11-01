import { useEffect, useRef } from 'react';
import { contextMenuCommands, readCommandContext } from '../commands/commands.js';
import { formatShortcut } from '../commands/shortcuts.js';

export interface ContextMenuProps {
  onOpenCatalog?(type: 'shape' | 'task' | 'grid'): void;
  x: number;
  y: number;
  onClose(): void;
}

/** Kontextmenü der Zeichenfläche – dieselben Befehle wie Menü und Tastatur. */
export function ContextMenu({ x, y, onClose, onOpenCatalog }: ContextMenuProps) {
  const element = useRef<HTMLDivElement | null>(null);
  const context = readCommandContext(onOpenCatalog ? { openInsertCatalog: onOpenCatalog } : {});

  useEffect(() => {
    const close = (event: Event) => {
      if (!element.current?.contains(event.target as Node)) onClose();
    };
    const escape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('pointerdown', close);
    window.addEventListener('keydown', escape);
    element.current?.querySelector<HTMLButtonElement>('button:not([disabled])')?.focus();
    return () => {
      window.removeEventListener('pointerdown', close);
      window.removeEventListener('keydown', escape);
    };
  }, [onClose]);

  return (
    <div
      className="context-menu"
      style={{ left: x, top: y }}
      ref={element}
      role="menu"
      aria-label="Kontextmenü"
    >
      {contextMenuCommands().map((command) => (
        <button
          key={command.id}
          type="button"
          role="menuitem"
          disabled={!command.enabled(context)}
          onClick={() => {
            command.run(context);
            onClose();
          }}
        >
          <span>{command.label}</span>
          {command.shortcut ? <kbd>{formatShortcut(command.shortcut)}</kbd> : null}
        </button>
      ))}
    </div>
  );
}
