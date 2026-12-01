import { PushPinIcon } from '@phosphor-icons/react';
import type { CommandContext } from '../../commands/commands.js';
import { useUiStore } from '../../state/uiStore.js';
import { LayerPanel } from '../LayerPanel.js';
import { PageThumbnails } from './PageThumbnails.js';
import { SheetTab } from './SheetTab.js';

type PagesTab = 'seiten' | 'ebenen' | 'blatt';

const TABS: { id: PagesTab; label: string }[] = [
  { id: 'seiten', label: 'Seiten' },
  { id: 'ebenen', label: 'Ebenen' },
  { id: 'blatt', label: 'Blatt' },
];

/**
 * Thema „Seiten“ mit drei Reitern: Seiten (Miniaturen), Ebenen, Blatt.
 * Angeheftet bleibt es als Leiste links offen.
 */
export function PagesPanel({ context }: { context: Partial<CommandContext> }) {
  const pinned = useUiStore((state) => state.pagesPinned);
  const setPinned = useUiStore((state) => state.setPagesPinned);
  const openTray = useUiStore((state) => state.openTray);
  const tab = useUiStore((state) => state.pagesTab);
  const setTab = useUiStore((state) => state.setPagesTab);
  return (
    <div className="pages-panel">
      <div className="pages-panel-head">
        <div className="tabs" role="tablist" aria-label="Seiten-Bereich">
          {TABS.map((entry) => (
            <button
              key={entry.id}
              type="button"
              role="tab"
              id={`pages-tab-${entry.id}`}
              aria-selected={tab === entry.id}
              aria-controls={`pages-panel-${entry.id}`}
              onClick={() => setTab(entry.id)}
            >
              {entry.label}
            </button>
          ))}
        </div>
        <button
          type="button"
          className="icon-button pin-button"
          aria-pressed={pinned}
          aria-label="Anheften"
          title={pinned ? 'Nicht mehr anheften' : 'Offen lassen, während du arbeitest'}
          onClick={() => {
            setPinned(!pinned);
            openTray(null);
          }}
        >
          <PushPinIcon size={17} aria-hidden="true" />
        </button>
      </div>
      <div
        role="tabpanel"
        id={`pages-panel-${tab}`}
        aria-labelledby={`pages-tab-${tab}`}
        className="pages-tabpanel"
      >
        {tab === 'seiten' ? <PageThumbnails /> : null}
        {tab === 'ebenen' ? <LayerPanel /> : null}
        {tab === 'blatt' ? <SheetTab context={context} /> : null}
      </div>
    </div>
  );
}

/** Angeheftetes Seiten-Panel links über der Zeichenfläche. */
export function PinnedPages({ context }: { context: Partial<CommandContext> }) {
  const pinned = useUiStore((state) => state.pagesPinned);
  if (!pinned) return null;
  return (
    <aside className="pinned-pages" aria-label="Seiten">
      <PagesPanel context={context} />
    </aside>
  );
}
