import { PushPinIcon } from '@phosphor-icons/react';
import type { PageSetup } from '@abgen/model';
import { commandById, readCommandContext, type CommandContext } from '../../commands/commands.js';
import { useEditorStore } from '../../state/editorStore.js';
import { useUiStore } from '../../state/uiStore.js';
import { LayerPanel } from '../LayerPanel.js';
import { GuideList, LevelPreview, PageList, TeacherNote } from '../PagePanel.js';

/** Kurzname des Formats, z. B. „A4 · Hochformat“. */
export function formatLabel(setup: PageSetup): string {
  const { width, height } = setup.size;
  const short = Math.min(width, height);
  const long = Math.max(width, height);
  const name =
    short === 210 && long === 297
      ? 'A4'
      : short === 148 && long === 210
        ? 'A5'
        : short === 297 && long === 420
          ? 'A3'
          : `${width} × ${height} mm`;
  return `${name} · ${setup.orientation === 'portrait' ? 'Hochformat' : 'Querformat'}`;
}

function SheetSection({ context }: { context: Partial<CommandContext> }) {
  const setup = useEditorStore((state) => state.document.setup);
  const seed = useEditorStore((state) => state.document.seed);
  const run = (id: string) => {
    // Ein Dialog übernimmt: die (nicht angeheftete) Auswahl schließt.
    useUiStore.getState().openTray(null);
    commandById(id)?.run(readCommandContext(context));
  };
  const { margins } = setup;
  return (
    <section className="pages">
      <h2>Blatt</h2>
      <p className="sheet-info">
        <strong>{formatLabel(setup)}</strong>
        <span>
          Ränder {margins.top} · {margins.right} · {margins.bottom} · {margins.left} mm
        </span>
      </p>
      <div className="button-row">
        <button type="button" onClick={() => run('file.pageSetup')}>
          Seiteneinrichtung …
        </button>
        <button type="button" onClick={() => run('file.frame')}>
          Seitenrahmen …
        </button>
        <button type="button" onClick={() => run('task.rerollSheet')}>
          Blatt neu würfeln
        </button>
      </div>
      <p className="hint seed">Zufallszahl {seed}</p>
    </section>
  );
}

/**
 * Thema „Seiten“: Seiten, Ebenen, Blatt, Hinweis, Layoutlinien, Niveau-Vorschau.
 * Angeheftet bleibt es als Leiste links offen.
 */
export function PagesPanel({ context }: { context: Partial<CommandContext> }) {
  const pinned = useUiStore((state) => state.pagesPinned);
  const setPinned = useUiStore((state) => state.setPagesPinned);
  const openTray = useUiStore((state) => state.openTray);
  return (
    <div className="pages-panel">
      <div className="pages-panel-head">
        <button
          type="button"
          className="pill"
          aria-pressed={pinned}
          title={pinned ? 'Nicht mehr anheften' : 'Offen lassen, während du arbeitest'}
          onClick={() => {
            setPinned(!pinned);
            openTray(null);
          }}
        >
          <PushPinIcon size={16} aria-hidden="true" /> Anheften
        </button>
      </div>
      <PageList />
      <LayerPanel />
      <SheetSection context={context} />
      <TeacherNote />
      <GuideList />
      <section className="pages">
        <h2>Niveau-Vorschau</h2>
        <LevelPreview />
      </section>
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
