import { useCallback, useRef } from 'react';
import type { PointerEvent as ReactPointerEvent } from 'react';
import type { Item, WorksheetDocument } from '@abgen/model';
import {
  applyResize,
  constrainToAxis,
  contentBox,
  hitTest,
  lineatureTargets,
  marqueeHits,
  normalizeRect,
  pointerAngle,
  rotationFromPointer,
  rotatedBounds,
  sheetSize,
  snapMove,
  snapResize,
  snapRotation,
  snapTextToLineature,
  type LineatureFit,
  type Point,
  type Rect,
  type ResizeHandle,
  type SnapContext,
  type SnapItem,
} from '@abgen/render';
import { useEditorStore, itemsOnPage } from '../state/editorStore.js';
import { useSelectionStore } from '../state/selectionStore.js';
import { useViewStore } from '../state/viewStore.js';
import { useOverlayStore } from '../state/overlayStore.js';
import {
  applyLineatureFit,
  applyRects,
  expandGroups,
  moveGuide,
  setBubbleTail,
} from '../state/actions.js';
import { baselineOffsetFor } from '../text/baseline.js';
import { keepAspectWhileResizing } from './resizeAspect.js';
import { scaleContentPatch } from '../state/contentScale.js';
import { baselineOf, itemRect, ridersOf } from '../state/items.js';

/** Zusätzliche Trefferfläche für Touch (mm). */
const TOUCH_TOLERANCE_MM = 1.5;

/** Bewegung in Bildschirmpixeln, bis aus Antippen ein Verschieben wird. */
const DRAG_START_PX = 4;

const WRITABLE: readonly Item['type'][] = ['text', 'bubble'];

/**
 * Jeder Ziehvorgang bekommt einen eigenen Schlüssel, damit seine Änderungen zu
 * einem Undo-Schritt zusammengefasst werden – ein Zähler statt der Uhrzeit,
 * damit zwei schnelle Vorgänge nicht denselben Schlüssel erhalten.
 */
let dragCounter = 0;
const nextKey = (kind: string) => `${kind}-${(dragCounter += 1)}`;

type Drag =
  | {
      kind: 'move';
      pointerId: number;
      start: Point;
      startRects: Map<string, Rect>;
      key: string;
      /** Bildschirmposition beim Greifen: Erst ab einigen Pixeln wird verschoben. */
      client: { x: number; y: number };
      moved: boolean;
      /**
       * Textfelder auf einer gegriffenen Lineatur: Sie fahren mit, zählen aber
       * nicht zur Hülle – eingerastet wird mit der Lineatur selbst.
       */
      riders: Map<string, Rect>;
      /** Antippen eines schon gewählten Textfelds öffnet die Texteingabe. */
      tapToEdit: string | null;
    }
  | {
      kind: 'resize';
      pointerId: number;
      start: Point;
      itemId: string;
      /** Hülle der Auswahl beim Greifen. */
      startRect: Rect;
      /** Ausgangsgrößen aller ausgewählten Felder (Mehrfachauswahl skaliert mit). */
      startRects: Map<string, Rect>;
      /** Felder beim Greifen – Grundlage für den mitwachsenden Inhalt. */
      startItems: Map<string, Item>;
      rotation: number;
      handle: ResizeHandle;
      key: string;
    }
  | {
      kind: 'rotate';
      pointerId: number;
      itemId: string;
      center: Point;
      startAngle: number;
      startRotation: number;
      key: string;
    }
  | { kind: 'marquee'; pointerId: number; start: Point; additive: boolean }
  | {
      kind: 'guide';
      pointerId: number;
      guideId: string;
      axis: 'horizontal' | 'vertical';
      key: string;
    }
  | { kind: 'tail'; pointerId: number; itemId: string; key: string };

export interface CanvasInteraction {
  /** Zeigerereignis auf einem Feld. */
  onItemPointerDown(event: ReactPointerEvent, item: Item): void;
  /** Zeigerereignis auf einem Skalier-Anfasser. */
  onHandlePointerDown(event: ReactPointerEvent, handle: ResizeHandle, item: Item): void;
  /** Zeigerereignis auf dem Dreh-Griff. */
  onRotatePointerDown(event: ReactPointerEvent, item: Item): void;
  /** Zeigerereignis auf der Spitze einer Sprechblase (Phase 2.2). */
  onTailPointerDown(event: ReactPointerEvent, item: Item): void;
  /** Zeigerereignis auf einer Layoutlinie. */
  onGuidePointerDown(
    event: ReactPointerEvent,
    guide: { id: string; axis: 'horizontal' | 'vertical' },
  ): void;
  /** Zeigerereignis auf dem leeren Blatt (Auswahlrechteck). */
  onSheetPointerDown(event: ReactPointerEvent): void;
  onPointerMove(event: ReactPointerEvent): void;
  onPointerUp(event: ReactPointerEvent): void;
  /** Letzte Zeigerposition in mm – für Tab zwischen überlappenden Feldern. */
  lastPointer(): Point | null;
  /** Felder unter der letzten Zeigerposition, vorderstes zuerst. */
  itemsUnderPointer(): string[];
  /** Läuft gerade ein Zeigervorgang (Verschieben, Skalieren, Drehen, Auswahl)? */
  isDragging(): boolean;
  /** Art des laufenden Vorgangs, für den Zoom mit zwei Fingern. */
  dragKind(): 'move' | 'resize' | 'rotate' | 'marquee' | 'guide' | 'tail' | null;
  /** Bildschirmkoordinaten in Feldkoordinaten (mm) umrechnen. */
  toContentMm(clientX: number, clientY: number): Point | null;
  /** Laufenden Vorgang abbrechen (z. B. wenn eine Pinch-Geste übernimmt). */
  cancelDrag(): void;
}

export interface CanvasInteractionOptions {
  /** Liefert das Blatt-Element der angezeigten Seite. */
  sheetElement(): HTMLElement | null;
  pageIndex: number;
}

export function useCanvasInteraction({
  sheetElement,
  pageIndex,
}: CanvasInteractionOptions): CanvasInteraction {
  const drag = useRef<Drag | null>(null);
  const pointers = useRef(new Set<number>());
  const pointer = useRef<Point | null>(null);

  const toContentMm = useCallback(
    (clientX: number, clientY: number): Point | null => {
      const element = sheetElement();
      if (!element) return null;
      const document_ = useEditorStore.getState().document;
      const bounds = element.getBoundingClientRect();
      if (bounds.width === 0) return null;
      const sheet = sheetSize(document_.setup);
      const mmPerPx = sheet.width / bounds.width;
      const box = contentBox(document_.setup, pageIndex);
      return {
        x: (clientX - bounds.left) * mmPerPx - box.x,
        y: (clientY - bounds.top) * mmPerPx - box.y,
      };
    },
    [pageIndex, sheetElement],
  );

  const snapContext = useCallback(
    (document_: WorksheetDocument, exclude: readonly string[]): SnapContext => {
      const view = useViewStore.getState();
      const page = document_.pages[pageIndex];
      const box = contentBox(document_.setup, pageIndex);
      const others: SnapItem[] = itemsOnPage(document_, pageIndex)
        .filter((item) => !exclude.includes(item.id))
        .map((item) => {
          const baseline = baselineOf(item, document_.styles.defaultFontSize);
          return {
            id: item.id,
            rect: itemRect(item),
            rotation: item.rotation,
            ...(baseline === undefined ? {} : { baseline }),
          };
        });
      const frame = page?.frameId ? document_.frames[page.frameId] : undefined;
      const taskBlockLines =
        frame && frame.taskBlocks > 1
          ? Array.from({ length: frame.taskBlocks - 1 }, (_, index) =>
              Number((((index + 1) * box.height) / frame.taskBlocks).toFixed(1)),
            )
          : [];
      return {
        others,
        // Inhaltsbereich in Feldkoordinaten: linke obere Ecke ist (0, 0).
        content: { x: 0, y: 0, width: box.width, height: box.height },
        taskBlockLines,
        guides: (page?.guides ?? []).map((guide) => ({
          id: guide.id,
          axis: guide.axis,
          position: guide.position,
        })),
        settings: view.snap,
      };
    },
    [pageIndex],
  );

  const beginPointer = (event: ReactPointerEvent) => {
    pointers.current.add(event.pointerId);
    (event.target as HTMLElement).setPointerCapture?.(event.pointerId);
  };

  const suspended = (event: { altKey: boolean }) =>
    event.altKey || pointers.current.size > 1 || !useViewStore.getState().snap.enabled;

  const onItemPointerDown: CanvasInteraction['onItemPointerDown'] = (event, item) => {
    if (event.button !== 0 && event.pointerType === 'mouse') return;
    const point = toContentMm(event.clientX, event.clientY);
    if (!point) return;
    event.stopPropagation();
    beginPointer(event);

    const store = useSelectionStore.getState();
    const document_ = useEditorStore.getState().document;
    const additive = event.shiftKey || event.ctrlKey || event.metaKey;
    const tapToEdit =
      !additive &&
      !item.locked &&
      WRITABLE.includes(item.type) &&
      store.ids.length === 1 &&
      store.ids[0] === item.id
        ? item.id
        : null;
    if (additive) {
      store.select([item.id], 'toggle');
    } else if (store.ids.includes(item.id)) {
      // Gruppenmitglieder kommen mit.
      store.select(expandGroups(document_, pageIndex, store.ids));
    } else {
      store.select(expandGroups(document_, pageIndex, [item.id]));
    }
    const ids = useSelectionStore.getState().ids;

    if (item.locked) return;
    const startRects = new Map<string, Rect>();
    for (const candidate of itemsOnPage(document_, pageIndex)) {
      if (ids.includes(candidate.id) && !candidate.locked) {
        startRects.set(candidate.id, itemRect(candidate));
      }
    }
    if (startRects.size === 0) return;
    // Textfelder auf einer gegriffenen Lineatur fahren mit (ein Undo-Schritt).
    const pageItems = itemsOnPage(document_, pageIndex);
    const riders = new Map<string, Rect>();
    for (const id of ridersOf(pageItems, [...startRects.keys()])) {
      const rider = pageItems.find((candidate) => candidate.id === id);
      if (rider) riders.set(id, itemRect(rider));
    }
    drag.current = {
      kind: 'move',
      pointerId: event.pointerId,
      start: point,
      startRects,
      key: nextKey('move'),
      client: { x: event.clientX, y: event.clientY },
      moved: false,
      riders,
      tapToEdit,
    };
    useOverlayStore.getState().begin('move');
  };

  const onHandlePointerDown: CanvasInteraction['onHandlePointerDown'] = (event, handle, item) => {
    const point = toContentMm(event.clientX, event.clientY);
    if (!point || item.locked) return;
    event.stopPropagation();
    beginPointer(event);
    const document_ = useEditorStore.getState().document;
    const ids = useSelectionStore.getState().ids;
    const startRects = new Map<string, Rect>();
    const startItems = new Map<string, Item>();
    for (const candidate of itemsOnPage(document_, pageIndex)) {
      if (ids.includes(candidate.id) && !candidate.locked) {
        startRects.set(candidate.id, itemRect(candidate));
        startItems.set(candidate.id, candidate);
      }
    }
    if (startRects.size === 0) {
      startRects.set(item.id, itemRect(item));
      startItems.set(item.id, item);
    }
    drag.current = {
      kind: 'resize',
      pointerId: event.pointerId,
      start: point,
      itemId: item.id,
      startRect: hullOf([...startRects.values()]),
      startRects,
      startItems,
      rotation: startRects.size === 1 ? item.rotation : 0,
      handle,
      key: nextKey('resize'),
    };
    useOverlayStore.getState().begin('resize');
  };

  const onRotatePointerDown: CanvasInteraction['onRotatePointerDown'] = (event, item) => {
    const point = toContentMm(event.clientX, event.clientY);
    if (!point || item.locked) return;
    event.stopPropagation();
    beginPointer(event);
    const rect = itemRect(item);
    const center = { x: rect.x + rect.width / 2, y: rect.y + rect.height / 2 };
    drag.current = {
      kind: 'rotate',
      pointerId: event.pointerId,
      itemId: item.id,
      center,
      startAngle: pointerAngle(center, point),
      startRotation: item.rotation,
      key: nextKey('rotate'),
    };
    useOverlayStore.getState().begin('rotate');
  };

  const onTailPointerDown: CanvasInteraction['onTailPointerDown'] = (event, item) => {
    const point = toContentMm(event.clientX, event.clientY);
    if (!point || item.locked || item.type !== 'bubble') return;
    event.stopPropagation();
    beginPointer(event);
    drag.current = {
      kind: 'tail',
      pointerId: event.pointerId,
      itemId: item.id,
      key: nextKey('tail'),
    };
    useOverlayStore.getState().begin('move');
  };

  const onGuidePointerDown: CanvasInteraction['onGuidePointerDown'] = (event, guide) => {
    const point = toContentMm(event.clientX, event.clientY);
    if (!point) return;
    event.stopPropagation();
    beginPointer(event);
    drag.current = {
      kind: 'guide',
      pointerId: event.pointerId,
      guideId: guide.id,
      axis: guide.axis,
      key: nextKey('guide'),
    };
  };

  const onSheetPointerDown: CanvasInteraction['onSheetPointerDown'] = (event) => {
    if (event.button !== 0 && event.pointerType === 'mouse') return;
    const point = toContentMm(event.clientX, event.clientY);
    if (!point) return;
    beginPointer(event);
    const additive = event.shiftKey || event.ctrlKey || event.metaKey;
    if (!additive) useSelectionStore.getState().clear();
    drag.current = { kind: 'marquee', pointerId: event.pointerId, start: point, additive };
    useOverlayStore.getState().begin('marquee');
  };

  const onPointerMove: CanvasInteraction['onPointerMove'] = (event) => {
    const point = toContentMm(event.clientX, event.clientY);
    if (point) pointer.current = point;
    const current = drag.current;
    if (!current || !point || current.pointerId !== event.pointerId) return;
    // Nachlaufende Bewegungen nach dem Loslassen ignorieren (Maus, Stift, Finger).
    if (event.buttons === 0) {
      drag.current = null;
      useOverlayStore.getState().end();
      return;
    }

    const document_ = useEditorStore.getState().document;
    const overlay = useOverlayStore.getState();
    const zoom = useViewStore.getState().zoom;
    const pointerType =
      event.pointerType === 'mouse' ? 'mouse' : event.pointerType === 'pen' ? 'pen' : 'touch';

    if (current.kind === 'move') {
      if (!current.moved) {
        const distance = Math.hypot(
          event.clientX - current.client.x,
          event.clientY - current.client.y,
        );
        if (distance < DRAG_START_PX) return;
        current.moved = true;
      }
      const raw = { x: point.x - current.start.x, y: point.y - current.start.y };
      const delta = constrainToAxis(raw, event.shiftKey ? dominant(raw) : null);
      const ids = [...current.startRects.keys()];
      const hull = hullOf([...current.startRects.values()]);
      const moved = { ...hull, x: hull.x + delta.x, y: hull.y + delta.y };
      const firstId = ids[0]!;
      const firstItem = itemsOnPage(document_, pageIndex).find((item) => item.id === firstId);
      const baseline =
        ids.length === 1 && firstItem
          ? baselineOf(firstItem, document_.styles.defaultFontSize)
          : undefined;
      const snap = snapMove({
        moving: {
          id: firstId,
          rect: moved,
          ...(baseline === undefined ? {} : { baseline: baseline + delta.y }),
        },
        context: snapContext(document_, [...ids, ...current.riders.keys()]),
        pointerType,
        zoom,
        axisLock: event.shiftKey ? dominant(raw) : null,
        suspended: suspended(event),
      });
      const total = { x: delta.x + snap.delta.x, y: delta.y + snap.delta.y };
      // Text auf einer Lineatur: Grundlinie auf die nächste Schreiblinie.
      const fit =
        ids.length === 1 && firstItem && !suspended(event)
          ? lineatureFit(document_, firstItem, {
              ...current.startRects.get(firstId)!,
              x: current.startRects.get(firstId)!.x + total.x,
              y: current.startRects.get(firstId)!.y + delta.y,
            })
          : null;
      if (fit) {
        total.y = fit.y - current.startRects.get(firstId)!.y;
        snap.lines = [
          ...snap.lines.filter((line) => line.axis !== 'y'),
          {
            axis: 'y',
            position: fit.baseline,
            from: fit.target.x,
            to: fit.target.x + fit.target.width,
            kind: 'baseline',
            targetIds: [fit.targetId],
          },
        ];
      }
      applyRects(
        [...current.startRects.entries(), ...current.riders.entries()].map(([id, start]) => ({
          id,
          rect: { ...start, x: start.x + total.x, y: start.y + total.y },
        })),
        'Verschieben',
        current.key,
      );
      if (fit) applyLineatureFit(firstId, fit, current.key);
      overlay.setGuides(snap.lines, snap.spacing);
      return;
    }

    if (current.kind === 'resize') {
      const raw = { x: point.x - current.start.x, y: point.y - current.start.y };
      const types = itemsOnPage(document_, useSelectionStore.getState().pageIndex)
        .filter((item) => current.startRects.has(item.id))
        .map((item) => item.type);
      const keepAspect = keepAspectWhileResizing(types, current.handle, event.shiftKey);
      const next = applyResize(current.startRect, current.handle, raw, current.rotation, {
        keepAspect,
        fromCenter: event.ctrlKey || event.metaKey,
      });
      const snap = snapResize({
        moving: { id: current.itemId, rect: next, rotation: current.rotation },
        context: snapContext(document_, [current.itemId]),
        handle: current.handle,
        pointerType,
        zoom,
        suspended: suspended(event),
      });
      const snapped = applyResize(
        current.startRect,
        current.handle,
        {
          x: raw.x + (current.handle.includes('w') ? -snap.delta.x : snap.delta.x),
          y: raw.y + (current.handle.includes('n') ? -snap.delta.y : snap.delta.y),
        },
        current.rotation,
        { keepAspect, fromCenter: event.ctrlKey || event.metaKey },
      );
      // An der Ecke mit festem Seitenverhältnis wächst der Inhalt mit (Übungen,
      // Tabelle, Karofeld); an den Kanten oder verzerrt nur der Rahmen.
      const factor =
        keepAspect && current.handle.length === 2 && current.startRect.width > 0
          ? snapped.width / current.startRect.width
          : null;
      const defaultFontSize = document_.styles.defaultFontSize;
      applyRects(
        scaleWithin(current.startRect, snapped, current.startRects).map((entry) => {
          const start = current.startItems.get(entry.id);
          return factor !== null && start
            ? { ...entry, patch: scaleContentPatch(start, factor, defaultFontSize) }
            : entry;
        }),
        'Größe ändern',
        current.key,
      );
      overlay.setGuides(snap.lines);
      return;
    }

    if (current.kind === 'rotate') {
      const raw = rotationFromPointer(
        current.center,
        point,
        current.startAngle,
        current.startRotation,
      );
      const rotation = snapRotation(raw, { suspended: suspended(event) });
      applyRects([{ id: current.itemId, rotation }], 'Drehen', current.key);
      overlay.setRotationHint(rotation);
      return;
    }

    if (current.kind === 'tail') {
      const item = itemsOnPage(document_, pageIndex).find(
        (candidate) => candidate.id === current.itemId,
      );
      if (item && item.type === 'bubble') {
        setBubbleTail(
          current.itemId,
          {
            x: Math.round((point.x - item.x) * 10) / 10,
            y: Math.round((point.y - item.y) * 10) / 10,
          },
          current.key,
        );
      }
      return;
    }

    if (current.kind === 'guide') {
      const position = current.axis === 'vertical' ? point.x : point.y;
      moveGuide(current.guideId, position, current.key);
      return;
    }

    if (current.kind === 'marquee') {
      const marquee = normalizeRect({
        x: current.start.x,
        y: current.start.y,
        width: point.x - current.start.x,
        height: point.y - current.start.y,
      });
      overlay.setMarquee(marquee);
      const hits = marqueeHits(
        marquee,
        itemsOnPage(document_, pageIndex).map((item) => ({
          id: item.id,
          rect: itemRect(item),
          rotation: item.rotation,
        })),
      );
      useSelectionStore
        .getState()
        .select(expandGroups(document_, pageIndex, hits), current.additive ? 'add' : 'replace');
    }
  };

  const onPointerUp: CanvasInteraction['onPointerUp'] = (event) => {
    pointers.current.delete(event.pointerId);
    const current = drag.current;
    if (current?.pointerId === event.pointerId) {
      drag.current = null;
      useOverlayStore.getState().end();
      if (current.kind === 'move' && !current.moved && current.tapToEdit) {
        useSelectionStore.getState().startEditing(current.tapToEdit);
      }
    }
  };

  const itemsUnderPointer = useCallback((): string[] => {
    const point = pointer.current;
    if (!point) return [];
    const document_ = useEditorStore.getState().document;
    return itemsOnPage(document_, pageIndex)
      .filter((item) => hitTest(point, itemRect(item), item.rotation, TOUCH_TOLERANCE_MM))
      .reverse()
      .map((item) => item.id);
  }, [pageIndex]);

  return {
    onItemPointerDown,
    onHandlePointerDown,
    onRotatePointerDown,
    onTailPointerDown,
    onGuidePointerDown,
    onSheetPointerDown,
    onPointerMove,
    onPointerUp,
    lastPointer: () => pointer.current,
    itemsUnderPointer,
    isDragging: () => drag.current !== null,
    dragKind: () => drag.current?.kind ?? null,
    toContentMm,
    cancelDrag: () => {
      drag.current = null;
      useOverlayStore.getState().end();
    },
  };
}

function dominant(delta: Point): 'x' | 'y' {
  return Math.abs(delta.x) >= Math.abs(delta.y) ? 'x' : 'y';
}

/**
 * Mehrfachauswahl skalieren: jedes Feld behält seine Lage innerhalb der Hülle.
 */
function scaleWithin(from: Rect, to: Rect, rects: Map<string, Rect>): { id: string; rect: Rect }[] {
  const scaleX = from.width === 0 ? 1 : to.width / from.width;
  const scaleY = from.height === 0 ? 1 : to.height / from.height;
  return [...rects.entries()].map(([id, rect]) => ({
    id,
    rect: {
      x: to.x + (rect.x - from.x) * scaleX,
      y: to.y + (rect.y - from.y) * scaleY,
      width: rect.width * scaleX,
      height: rect.height * scaleY,
    },
  }));
}

function hullOf(rects: Rect[]): Rect {
  const bounds = rects.map((rect) => rotatedBounds(rect, 0));
  const minX = Math.min(...bounds.map((rect) => rect.x));
  const minY = Math.min(...bounds.map((rect) => rect.y));
  const maxX = Math.max(...bounds.map((rect) => rect.x + rect.width));
  const maxY = Math.max(...bounds.map((rect) => rect.y + rect.height));
  return { x: minX, y: minY, width: maxX - minX, height: maxY - minY };
}

/**
 * Schreibzeile einer Lineatur für ein Textfeld an dieser Stelle – nur bei
 * eingeschaltetem „An Lineatur einrasten“ und für gerade, oben ausgerichtete Texte.
 */
function lineatureFit(
  document_: WorksheetDocument,
  item: Item,
  rect: Rect,
): (LineatureFit & { target: Rect }) | null {
  const settings = useViewStore.getState().snap;
  if (!settings.enabled || !settings.lineature) return null;
  if (item.type !== 'text' || item.rotation !== 0 || (item.valign && item.valign !== 'top')) {
    return null;
  }
  const pageIndex = useSelectionStore.getState().pageIndex;
  const targets = lineatureTargets(itemsOnPage(document_, pageIndex), [item.id]);
  const fit = snapTextToLineature({
    rect,
    targets,
    baselineOffset: baselineOffsetFor(item, document_),
  });
  if (!fit) return null;
  const target = targets.find((candidate) => candidate.id === fit.targetId)!;
  return { ...fit, target: target.rect };
}
