import { XIcon } from '@phosphor-icons/react';
import { useSelectionStore } from '../../state/selectionStore.js';
import { useUiStore } from '../../state/uiStore.js';
import { PropertiesPanel } from '../PropertiesPanel.js';

/**
 * „Alle Einstellungen“: alle Eigenschaften des gewählten Feldes in einer
 * Seitenleiste rechts. Sie bleibt offen, bis man sie schließt; ohne Auswahl
 * ist sie ausgeblendet.
 */
export function SettingsDrawer() {
  const open = useUiStore((state) => state.settingsOpen);
  const setOpen = useUiStore((state) => state.setSettingsOpen);
  const selected = useSelectionStore((state) => state.ids.length);
  if (!open || selected === 0) return null;
  return (
    <aside className="settings-drawer" aria-label="Alle Einstellungen">
      <header>
        <h2>Alle Einstellungen</h2>
        <button
          type="button"
          className="icon-button"
          aria-label="Einstellungen schließen"
          title="Einstellungen schließen"
          onClick={() => setOpen(false)}
        >
          <XIcon size={18} aria-hidden="true" />
        </button>
      </header>
      <PropertiesPanel />
    </aside>
  );
}
