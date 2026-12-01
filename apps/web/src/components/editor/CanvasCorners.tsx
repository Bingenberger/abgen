import {
  CaretLeftIcon,
  CaretRightIcon,
  CornersOutIcon,
  GridFourIcon,
  MagnetIcon,
  MinusIcon,
  PlusIcon,
  RulerIcon,
  TextAlignLeftIcon,
} from '@phosphor-icons/react';
import { COMMANDS } from '../../commands/commands.js';
import { readCommandContext } from '../../commands/commands.js';
import { useEditorStore } from '../../state/editorStore.js';
import { useSelectionStore } from '../../state/selectionStore.js';
import { useViewStore } from '../../state/viewStore.js';

const run = (id: string) =>
  COMMANDS.find((command) => command.id === id)?.run(readCommandContext());

/** Ecken unten: links Hilfen zum Ausrichten, rechts Zoom und Seitenanzeige. */
export function CanvasCorners() {
  const snap = useViewStore((state) => state.snap);
  const showGrid = useViewStore((state) => state.showGrid);
  const showGuides = useViewStore((state) => state.showGuides);
  const zoom = useViewStore((state) => state.zoom);
  const zoomBy = useViewStore((state) => state.zoomBy);
  const fitPage = useViewStore((state) => state.fitPage);
  const pageCount = useEditorStore((state) => state.document.pages.length);
  const pageIndex = useSelectionStore((state) => state.pageIndex);
  const setPage = useSelectionStore((state) => state.setPage);

  const toggles = [
    {
      id: 'view.toggleSnap',
      label: 'Einrasten',
      on: snap.enabled,
      icon: <MagnetIcon size={18} />,
      testId: 'snap-state',
    },
    {
      id: 'view.toggleLineatureSnap',
      label: 'An Lineatur einrasten',
      on: snap.lineature,
      icon: <TextAlignLeftIcon size={18} />,
    },
    { id: 'view.toggleGrid', label: 'Raster', on: showGrid, icon: <GridFourIcon size={18} /> },
    {
      id: 'view.toggleGuides',
      label: 'Layoutlinien',
      on: showGuides,
      icon: <RulerIcon size={18} />,
    },
  ];

  return (
    <>
      <div className="canvas-corner corner-left" role="group" aria-label="Hilfen">
        {toggles.map((toggle) => (
          <button
            key={toggle.id}
            type="button"
            className="icon-button"
            aria-label={toggle.label}
            title={toggle.label}
            aria-pressed={toggle.on}
            {...(toggle.testId ? { 'data-testid': toggle.testId } : {})}
            onClick={() => run(toggle.id)}
          >
            <span aria-hidden="true">{toggle.icon}</span>
          </button>
        ))}
      </div>
      <div className="canvas-corner corner-right">
        <button
          type="button"
          className="icon-button"
          aria-label="Vorige Seite"
          title="Vorige Seite"
          disabled={pageIndex === 0}
          onClick={() => setPage(pageIndex - 1)}
        >
          <CaretLeftIcon size={16} aria-hidden="true" />
        </button>
        <span className="page-indicator" data-testid="page-indicator">
          Seite {pageIndex + 1} / {pageCount}
        </span>
        <button
          type="button"
          className="icon-button"
          aria-label="Nächste Seite"
          title="Nächste Seite"
          disabled={pageIndex >= pageCount - 1}
          onClick={() => setPage(pageIndex + 1)}
        >
          <CaretRightIcon size={16} aria-hidden="true" />
        </button>
        <span className="action-divider" />
        <button
          type="button"
          className="icon-button"
          aria-label="Verkleinern"
          onClick={() => zoomBy(-1)}
        >
          <MinusIcon size={17} aria-hidden="true" />
        </button>
        <output aria-label="Zoom" data-testid="zoom">
          {Math.round(zoom * 100)} %
        </output>
        <button
          type="button"
          className="icon-button"
          aria-label="Vergrößern"
          onClick={() => zoomBy(1)}
        >
          <PlusIcon size={17} aria-hidden="true" />
        </button>
        <button
          type="button"
          className="icon-button"
          aria-label="Seite einpassen"
          title="Seite einpassen"
          onClick={() => fitPage(useEditorStore.getState().document.setup)}
        >
          <CornersOutIcon size={18} aria-hidden="true" />
        </button>
      </div>
    </>
  );
}
