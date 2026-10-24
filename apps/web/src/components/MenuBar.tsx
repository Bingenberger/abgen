import { useEffect, useRef } from 'react';
import {
  COMMAND_GROUP_LABEL,
  commandsByGroup,
  readCommandContext,
  type CommandContext,
  type CommandGroup,
} from '../commands/commands.js';
import { formatShortcut } from '../commands/shortcuts.js';
import { useEditorStore } from '../state/editorStore.js';
import { useSelectionStore } from '../state/selectionStore.js';
import { useViewStore } from '../state/viewStore.js';

const GROUPS: CommandGroup[] = [
  'datei',
  'bearbeiten',
  'einfuegen',
  'anordnen',
  'ausrichten',
  'ansicht',
  'hilfe',
];

export interface MenuBarProps {
  context: Partial<CommandContext>;
}

/** Menüleiste: jeder Befehl ist hier, im Kontextmenü und per Tastatur erreichbar. */
export function MenuBar({ context: extra }: MenuBarProps) {
  // Diese Werte entscheiden, welche Befehle verfügbar sind: die Menüleiste muss
  // sich bei jeder Änderung daran neu zeichnen.
  useSelectionStore((state) => state.ids.length);
  useEditorStore((state) => state.past.length);
  useEditorStore((state) => state.future.length);
  useEditorStore((state) => state.document.pages.length);
  const context = readCommandContext(extra);
  const zoom = useViewStore((state) => state.zoom);
  const snapEnabled = useViewStore((state) => state.snap.enabled);
  const dirty = useEditorStore((state) => state.dirty);
  const container = useRef<HTMLDivElement | null>(null);

  // Offene Menüs schließen, sobald außerhalb geklickt wird.
  useEffect(() => {
    const close = (event: Event) => {
      if (container.current?.contains(event.target as Node)) return;
      for (const details of container.current?.querySelectorAll('details[open]') ?? []) {
        details.removeAttribute('open');
      }
    };
    window.addEventListener('pointerdown', close);
    return () => window.removeEventListener('pointerdown', close);
  }, []);

  return (
    <div className="menubar" ref={container}>
      <nav aria-label="Menü">
        {GROUPS.map((group) => (
          <details key={group} className="menu">
            <summary role="button" aria-haspopup="menu">
              {COMMAND_GROUP_LABEL[group]}
            </summary>
            <div className="menu-items" role="menu">
              {commandsByGroup(group).map((command) => (
                <button
                  key={command.id}
                  type="button"
                  role="menuitem"
                  disabled={!command.enabled(context)}
                  onClick={(event) => {
                    command.run(context);
                    event.currentTarget.closest('details')?.removeAttribute('open');
                  }}
                >
                  <span>{command.label}</span>
                  {command.shortcut ? <kbd>{formatShortcut(command.shortcut)}</kbd> : null}
                </button>
              ))}
            </div>
          </details>
        ))}
      </nav>

      <div className="menubar-status">
        <span className={dirty ? 'dirty' : 'saved'}>
          {dirty ? 'Nicht gespeichert' : 'Gespeichert'}
        </span>
        <span className="zoom-display" data-testid="zoom">
          {Math.round(zoom * 100)} %
        </span>
        <span className={snapEnabled ? 'snap-on' : 'snap-off'} data-testid="snap-state">
          Einrasten {snapEnabled ? 'ein' : 'aus'}
        </span>
      </div>
    </div>
  );
}
