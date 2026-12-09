import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type {
  DragEvent as ReactDragEvent,
  PointerEvent as ReactPointerEvent,
  WheelEvent as ReactWheelEvent,
} from 'react';
import {
  contentBox,
  flowChains,
  itemStyle,
  numberingMap,
  PageFrameView,
  ScaledContent,
  type RenderContext,
} from '@abgen/render';
import type { GridItem as GridItemType, Item, TableItem as TableItemType } from '@abgen/model';
import { useEditorStore, itemsOnPage } from '../state/editorStore.js';
import { useSelectionStore } from '../state/selectionStore.js';
import { useViewStore } from '../state/viewStore.js';
import { useOverlayStore } from '../state/overlayStore.js';
import { insertItem, selectionBounds } from '../state/actions.js';
import { useImageEditStore } from '../state/imageEditStore.js';
import { useImageImportStore } from '../state/imageImport.js';
import { assetUrl } from '../api/assets.js';
import { TOOL_MIME } from '../palette/palette.js';
import type { CreateItemOptions, ToolType } from '../state/factories.js';
import { useCanvasInteraction } from '../hooks/useCanvasInteraction.js';
import { usePinchZoom } from '../hooks/usePinchZoom.js';
import { PageSheet } from './PageSheet.js';
import { MemoItemView } from './ItemView.js';
import { matchesLevel } from '@abgen/render';
import type { EditableTextItem } from './TextEditor.js';
import { TaskEditor } from './TaskEditor.js';

import { GridOverlay } from './GridOverlay.js';
import { SelectionOverlay } from './SelectionOverlay.js';
import { GuideOverlay } from './GuideOverlay.js';
import { ContextMenu } from './ContextMenu.js';

const loadTextEditor = () => import('./TextEditor.js');
const TextEditor = lazy(() => loadTextEditor().then((module) => ({ default: module.TextEditor })));
const TableOverlay = lazy(() =>
  import('./TableOverlay.js').then((module) => ({ default: module.TableOverlay })),
);

export interface CanvasProps {
  onOpenCatalog?(type: 'shape' | 'task' | 'grid'): void;
  onInteractionReady?(interaction: { itemsUnderPointer(): string[] }): void;
  /** Meldet den Texteditor, damit die Werkzeuge ihn bedienen können. */
  onTextEditor?(editor: unknown): void;
}

/** Zeichenfläche mit allen Seiten untereinander, Zoom und Zeigerbedienung. */
export function Canvas({ onInteractionReady, onTextEditor, onOpenCatalog }: CanvasProps) {
  const document_ = useEditorStore((state) => state.document);
  const pageIndex = useSelectionStore((state) => state.pageIndex);
  const selectedIds = useSelectionStore((state) => state.ids);
  const editingId = useSelectionStore((state) => state.editingId);
  const startEditing = useSelectionStore((state) => state.startEditing);
  const stopEditing = useSelectionStore((state) => state.stopEditing);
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
    viewport: () => viewport.current,
  });
  const pinch = usePinchZoom({
    dragKind: interaction.dragKind,
    cancelDrag: interaction.cancelDrag,
    viewport: () => viewport.current,
  });

  useEffect(() => {
    onInteractionReady?.(interaction);
  }, [interaction, onInteractionReady]);

  // Den Texteditor gleich laden: Nach dem Einfügen schreibt man sofort.
  useEffect(() => {
    void loadTextEditor().catch(() => undefined);
  }, []);

  // Neue Felder landen in der Mitte des sichtbaren Teils der aktuellen Seite.
  const toContentMm = interaction.toContentMm;
  useEffect(() => {
    useViewStore.getState().setVisibleCenter(() => {
      const view = viewport.current?.getBoundingClientRect();
      const sheet = sheets.current.get(pageIndex)?.getBoundingClientRect();
      if (!view || !sheet) return null;
      const left = Math.max(view.left, sheet.left);
      const right = Math.min(view.right, sheet.right);
      const top = Math.max(view.top, sheet.top);
      const bottom = Math.min(view.bottom, sheet.bottom);
      if (right <= left || bottom <= top) return null;
      return toContentMm((left + right) / 2, (top + bottom) / 2);
    });
    return () => useViewStore.getState().setVisibleCenter(null);
  }, [pageIndex, toContentMm]);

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

  const level = useViewStore((state) => state.level);
  const numbers = useMemo(() => numberingMap(document_), [document_]);
  const flow = useMemo(() => flowChains(document_), [document_]);
  const contextFor = (index: number): RenderContext => ({
    document: document_,
    pageIndex: index,
    mode: 'edit',
    assetUrl: (id) => assetUrl(document_.assets[id]),
    numbers,
    flow,
    // Niveau-Vorschau: Im Editor sind die Symbole immer zu sehen (Phase 8.2).
    ...(level === 'all' ? {} : { level }),
    showLevelMarks: true,
  });

  // Stabile Rückrufe für die Felder: Sie greifen über eine Ref auf den
  // aktuellen Stand zu, damit unveränderte Felder nicht neu gezeichnet werden.
  const latest = useRef({ interaction, startEditing });
  latest.current = { interaction, startEditing };
  const onItemPointerDown = useCallback(
    (event: ReactPointerEvent, item: Item) =>
      latest.current.interaction.onItemPointerDown(event, item),
    [],
  );
  const onItemDoubleClick = useCallback((target: Item) => {
    if (target.type === 'image' && !target.locked) {
      useImageEditStore.getState().open(target.id);
      return;
    }
    if (
      target.locked ||
      (target.type !== 'text' && target.type !== 'bubble' && target.type !== 'task')
    ) {
      return;
    }
    latest.current.startEditing(target.id);
  }, []);

  /** Werkzeug aus der Werkzeugleiste auf das Blatt ziehen (Phase 2). */
  const onDrop = (event: ReactDragEvent<HTMLDivElement>) => {
    // Bilddateien aus anderen Apps: erst Lizenz bestätigen, dann an der Ablegestelle einfügen.
    if (event.dataTransfer.files.length > 0) {
      // Immer abfangen: Sonst öffnete der Browser z. B. ein PDF und verließe den Editor.
      event.preventDefault();
      const position = interaction.toContentMm(event.clientX, event.clientY);
      useImageImportStore
        .getState()
        .request(event.dataTransfer.files, ...(position ? [position] : []));
      return;
    }
    const raw = event.dataTransfer.getData(TOOL_MIME);
    if (!raw) return;
    event.preventDefault();
    const position = interaction.toContentMm(event.clientX, event.clientY);
    const payload = JSON.parse(raw) as { type: ToolType; options?: CreateItemOptions };
    if (payload.type === 'image') return; // Bild braucht erst den Upload-Dialog
    insertItem(payload.type, { ...(payload.options ?? {}), ...(position ? { at: position } : {}) });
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
      onPointerDownCapture={(event) => {
        interaction.stopGlide();
        pinch.onPointerDown(event);
      }}
      // Finger neben den Seiten scrollen ebenfalls.
      onPointerDown={interaction.onViewportPointerDown}
      // Felder werden mit dem Zeiger verschoben. Das eingebaute Ziehen des Browsers
      // (etwa eines Bildes samt Bilddatei) darf nicht starten: Beim Loslassen sähe es
      // aus wie ein von außen hineingezogenes Bild.
      onDragStart={(event) => {
        // Markierten Text im Texteditor darf man weiter mit der Maus verschieben.
        if ((event.target as Element).closest?.('[contenteditable="true"]')) return;
        event.preventDefault();
      }}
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
        if (!interaction.onContextMenu()) return;
        setMenu({ x: event.clientX, y: event.clientY });
      }}
      aria-label="Zeichenfläche"
    >
      <div className="canvas-pages" style={{ zoom }}>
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
              onDragOver={(event) => {
                if (
                  event.dataTransfer.types.includes(TOOL_MIME) ||
                  event.dataTransfer.types.includes('Files')
                ) {
                  event.preventDefault();
                  event.dataTransfer.dropEffect = 'copy';
                }
              }}
              onDrop={onDrop}
            >
              {page.frameId && document_.frames[page.frameId] ? (
                <PageFrameView
                  frame={document_.frames[page.frameId]!}
                  context={contextFor(index)}
                  content={{ width: box.width, height: box.height }}
                />
              ) : null}

              {page.items.length === 0 ? (
                <p className="empty-hint">Dieses Blatt ist leer.</p>
              ) : null}
              {/* Niveau-Vorschau blendet andere Stufen aus (Phase 8.2). */}
              {page.items
                .filter((item) => matchesLevel(item, level === 'all' ? undefined : level))
                .map((item) =>
                  item.id === editingId && item.type === 'task' ? (
                    <div
                      key={item.id}
                      style={itemStyle(item)}
                      className={`item item-${item.type} is-editing`}
                      data-item-id={item.id}
                      data-item-type={item.type}
                      onPointerDown={(event) => event.stopPropagation()}
                    >
                      {/* Beim Bearbeiten so groß wie im Druck (Größe in %). */}
                      <ScaledContent item={item}>
                        <TaskEditor item={item} context={contextFor(index)} />
                      </ScaledContent>
                    </div>
                  ) : item.id === editingId && (item.type === 'text' || item.type === 'bubble') ? (
                    <div
                      key={item.id}
                      style={itemStyle(item)}
                      className={`item item-${item.type} is-editing`}
                      data-item-id={item.id}
                      data-item-type={item.type}
                      /* Klicks im Texteditor dürfen die Auswahl nicht aufheben. */
                      onPointerDown={(event) => event.stopPropagation()}
                    >
                      <Suspense fallback={<span className="hint">Texteditor wird geladen …</span>}>
                        <TextEditor
                          item={item as EditableTextItem}
                          context={contextFor(index)}
                          onReady={(instance) => onTextEditor?.(instance)}
                          onFinish={stopEditing}
                        />
                      </Suspense>
                    </div>
                  ) : (
                    <MemoItemView
                      key={item.id}
                      item={item}
                      context={contextFor(index)}
                      selected={index === pageIndex && selectedIds.includes(item.id)}
                      onPointerDown={onItemPointerDown}
                      onDoubleClick={onItemDoubleClick}
                    />
                  ),
                )}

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

              {index === pageIndex
                ? page.items
                    .filter((item) => item.type === 'grid' && selectedIds.includes(item.id))
                    .map((item) => (
                      <div key={`grid-${item.id}`} style={itemStyle(item)} className="table-layer">
                        <GridOverlay item={item as GridItemType} />
                      </div>
                    ))
                : null}

              {index === pageIndex
                ? page.items
                    .filter((item) => item.type === 'table' && selectedIds.includes(item.id))
                    .map((item) => (
                      <div key={`tbl-${item.id}`} style={itemStyle(item)} className="table-layer">
                        <Suspense fallback={null}>
                          <TableOverlay item={item as TableItemType} context={contextFor(index)} />
                        </Suspense>
                      </div>
                    ))
                : null}

              {index === pageIndex ? (
                <SelectionOverlay
                  items={selected}
                  hull={hull}
                  zoom={zoom}
                  rotationHint={rotationHint}
                  onHandlePointerDown={interaction.onHandlePointerDown}
                  onRotatePointerDown={interaction.onRotatePointerDown}
                  onTailPointerDown={interaction.onTailPointerDown}
                />
              ) : null}
            </PageSheet>
          </div>
        ))}
      </div>

      {menu ? (
        <ContextMenu
          x={menu.x}
          y={menu.y}
          {...(onOpenCatalog ? { onOpenCatalog } : {})}
          onClose={() => setMenu(null)}
        />
      ) : null}
    </div>
  );
}
