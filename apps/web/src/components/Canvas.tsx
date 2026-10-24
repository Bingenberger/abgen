import { useEffect, useRef, useState } from 'react';
import type { WheelEvent as ReactWheelEvent } from 'react';
import { contentBox } from '@abgen/render';
import { useEditorStore, itemsOnPage } from '../state/editorStore.js';
import { useSelectionStore } from '../state/selectionStore.js';
import { useViewStore } from '../state/viewStore.js';
import { useOverlayStore } from '../state/overlayStore.js';
import { selectionBounds } from '../state/actions.js';
import { useCanvasInteraction } from '../hooks/useCanvasInteraction.js';
import { usePinchZoom } from '../hooks/usePinchZoom.js';
import { PageSheet } from './PageSheet.js';
import { ItemView } from './ItemView.js';
import { SelectionOverlay } from './SelectionOverlay.js';
import { GuideOverlay } from './GuideOverlay.js';
import { ContextMenu } from './ContextMenu.js';

export interface CanvasProps {
  onInteractionReady?(interaction: { itemsUnderPointer(): string[] }): void;
}

/** Zeichenfläche mit allen Seiten untereinander, Zoom und Zeigerbedienung. */
export function Canvas({ onInteractionReady }: CanvasProps) {
  const document_ = useEditorStore((state) => state.document);
  const pageIndex = useSelectionStore((state) => state.pageIndex);
  const selectedIds = useSelectionStore((state) => state.ids);
  const setPage = useSelectionStore((state) => state.setPage);
  const zoom = useViewStore((state) => state.zoom);
  const setZoom = useViewStore((state) => state.setZoom);
  const setViewport = useViewStore((state) => state.setViewport);
  const showGrid = useViewStore((state) => state.showGrid);
  const gridStep = useViewStore((state) => state.snap.grid.step);
  const showGuides = useViewStore((state) => state.showGuides);
  const { guides: snapLines, spacing, marquee, rotationHint } = useOverlayStore();

  const viewport = useRef<HTMLDivElement | null>(null);
  const sheets = useRef(new Map<number, HTMLElement>());
  const [menu, setMenu] = useState<{ x: number; y: number } | null>(null);

  const interaction = useCanvasInteraction({
    pageIndex,
    sheetElement: () => sheets.current.get(pageIndex) ?? null,
  });
  const pinch = usePinchZoom({
    dragKind: interaction.dragKind,
    cancelDrag: interaction.cancelDrag,
  });

  useEffect(() => {
    onInteractionReady?.(interaction);
  }, [interaction, onInteractionReady]);

  // Größe der Zeichenfläche melden, damit „Seite einpassen“ jederzeit rechnen kann.
  useEffect(() => {
    const element = viewport.current;
    if (!element) return;
    const report = () => setViewport({ width: element.clientWidth, height: element.clientHeight });
    report();
    const observer = new ResizeObserver(report);
    observer.observe(element);
    return () => observer.disconnect();
  }, [setViewport]);

  /** Strg+Mausrad zoomt um die Zeigerposition. */
  const onWheel = (event: ReactWheelEvent<HTMLDivElement>) => {
    if (!event.ctrlKey && !event.metaKey) return;
    event.preventDefault();
    const element = viewport.current;
    if (!element) return;
    const factor = Math.exp(-event.deltaY / 400);
    const next = Math.min(8, Math.max(0.1, zoom * factor));
    const rect = element.getBoundingClientRect();
    const pointerX = event.clientX - rect.left + element.scrollLeft;
    const pointerY = event.clientY - rect.top + element.scrollTop;
    const ratio = next / zoom;
    setZoom(next);
    requestAnimationFrame(() => {
      element.scrollLeft = pointerX * ratio - (event.clientX - rect.left);
      element.scrollTop = pointerY * ratio - (event.clientY - rect.top);
    });
  };

  const selected = itemsOnPage(document_, pageIndex).filter((item) =>
    selectedIds.includes(item.id),
  );
  const hull = selectionBounds(document_, pageIndex, selectedIds);
  const box = contentBox(document_.setup, pageIndex);

  return (
    <div
      className="canvas"
      ref={viewport}
      onWheel={onWheel}
      onPointerDownCapture={pinch.onPointerDown}
      onPointerMove={(event) => {
        pinch.onPointerMove(event);
        if (!pinch.active()) interaction.onPointerMove(event);
      }}
      onPointerUp={(event) => {
        pinch.onPointerUp(event);
        interaction.onPointerUp(event);
      }}
      onPointerCancel={(event) => {
        pinch.onPointerUp(event);
        interaction.onPointerUp(event);
      }}
      onContextMenu={(event) => {
        event.preventDefault();
        setMenu({ x: event.clientX, y: event.clientY });
      }}
      aria-label="Zeichenfläche"
    >
      <div className="canvas-pages" style={{ transform: `scale(${zoom})` }}>
        {document_.pages.map((page, index) => (
          <div
            key={page.id}
            ref={(element) => {
              if (element) sheets.current.set(index, element);
              else sheets.current.delete(index);
            }}
            onPointerDownCapture={() => {
              if (index !== pageIndex) setPage(index);
            }}
          >
            <PageSheet
              setup={document_.setup}
              pageIndex={index}
              label={`Seite ${index + 1} von ${document_.pages.length}`}
              grid={{ visible: showGrid, step: gridStep }}
              active={index === pageIndex}
              onPointerDown={interaction.onSheetPointerDown}
            >
              {page.items.length === 0 ? (
                <p className="empty-hint">Dieses Blatt ist leer.</p>
              ) : null}
              {page.items.map((item) => (
                <ItemView
                  key={item.id}
                  item={item}
                  document={document_}
                  selected={index === pageIndex && selectedIds.includes(item.id)}
                  onPointerDown={interaction.onItemPointerDown}
                />
              ))}

              <GuideOverlay
                content={{ x: 0, y: 0, width: box.width, height: box.height }}
                zoom={zoom}
                guides={page.guides}
                showGuides={showGuides}
                snapLines={index === pageIndex ? snapLines : []}
                spacing={index === pageIndex ? spacing : []}
                marquee={index === pageIndex ? marquee : null}
                onGuidePointerDown={interaction.onGuidePointerDown}
              />

              {index === pageIndex ? (
                <SelectionOverlay
                  items={selected}
                  hull={hull}
                  zoom={zoom}
                  rotationHint={rotationHint}
                  onHandlePointerDown={interaction.onHandlePointerDown}
                  onRotatePointerDown={interaction.onRotatePointerDown}
                />
              ) : null}
            </PageSheet>
          </div>
        ))}
      </div>

      {menu ? <ContextMenu x={menu.x} y={menu.y} onClose={() => setMenu(null)} /> : null}
    </div>
  );
}
