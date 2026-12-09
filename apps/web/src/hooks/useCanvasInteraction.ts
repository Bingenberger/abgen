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
import { glideStep, velocityOf, type PanSample } from './touchPan.js';

/** Zusätzliche Trefferfläche für Touch (mm). */
const TOUCH_TOLERANCE_MM = 1.5;

/** Bewegung in Bildschirmpixeln, bis aus Antippen ein Verschieben wird. */
const DRAG_START_PX = 4;
/** Ab so viel Bewegung (px) scrollt ein Finger, statt zu tippen. */
const TOUCH_SLOP_PX = 10;
/** So lange still halten, dann zieht der Finger ein Auswahlrechteck (ms). */
const LONG_PRESS_MS = 450;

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
  | {
      kind: 'marquee';
      pointerId: number;
      start: Point;
      additive: boolean;
      /** Mit dem Finger nach langem Halten begonnen. */
      touch?: true;
    }
  | {
      kind: 'guide';
      pointerId: number;
      guideId: string;
      axis: 'horizontal' | 'vertical';
      key: string;
    }
  | { kind: 'tail'; pointerId: number; itemId: string; key: string }
  | {
      /** Ein Finger scrollt die Ansicht (Tablet). Tippen ohne Bewegung wählt aus. */
      kind: 'pan';
      pointerId: number;
      client: Point;
      scroll: Point;
      /** Startpunkt in mm – für das Auswahlrechteck nach langem Halten. */
      start: Point | null;
      /** Feld unter dem Finger: Tippen wählt es aus. Auf freiem Papier hebt Tippen die Auswahl auf. */
      tap: { itemId: string } | 'clear' | null;
      moved: boolean;
      timer: ReturnType<typeof setTimeout> | null;
      samples: PanSample[];
    };

export type DragKind = Drag['kind'];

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
  /** Zeigerereignis auf dem leeren Blatt (Auswahlrechteck; Finger: scrollen). */
  onSheetPointerDown(event: ReactPointerEvent): void;
  /** Zeigerereignis neben den Seiten (Finger: scrollen). */
  onViewportPointerDown(event: ReactPointerEvent): void;
  /** Nachgleiten nach einem Wisch anhalten. */
  stopGlide(): void;
  /**
   * Der Browser will ein Kontextmenü zeigen (Maus rechts, auf Android langes Drücken).
   * Wählt ein gehaltenes Feld aus; false, wenn der Finger gerade scrollt oder ein
   * Auswahlrechteck zieht.
   */
  onContextMenu(): boolean;
  onPointerMove(event: ReactPointerEvent): void;
  onPointerUp(event: ReactPointerEvent): void;
  /** Letzte Zeigerposition in mm – für Tab zwischen überlappenden Feldern. */
  lastPointer(): Point | null;
  /** Felder unter der letzten Zeigerposition, vorderstes zuerst. */
  itemsUnderPointer(): string[];
  /** Läuft gerade ein Zeigervorgang (Verschieben, Skalieren, Drehen, Auswahl)? */
  isDragging(): boolean;
  /** Art des laufenden Vorgangs, für den Zoom mit zwei Fingern. */
  dragKind(): DragKind | null;
  /** Bildschirmkoordinaten in Feldkoordinaten (mm) umrechnen. */
  toContentMm(clientX: number, clientY: number): Point | null;
  /** Laufenden Vorgang abbrechen (z. B. wenn eine Pinch-Geste übernimmt). */
  cancelDrag(): void;
}

export interface CanvasInteractionOptions {
  /** Liefert das Blatt-Element der angezeigten Seite. */
  sheetElement(): HTMLElement | null;
  /** Der scrollbare Bereich mit allen Seiten. */
  viewport(): HTMLElement | null;
  pageIndex: number;
}

export function useCanvasInteraction({
  sheetElement,
  viewport,
  pageIndex,
}: CanvasInteractionOptions): CanvasInteraction {
  const drag = useRef<Drag | null>(null);
  const glide = useRef<number | null>(null);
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

  const stopGlide = () => {
    if (glide.current !== null) cancelAnimationFrame(glide.current);
    glide.current = null;
  };

  /**
   * Weitere Finger starten keinen eigenen Vorgang: Sie zoomen mit dem ersten oder
   * setzen beim Ziehen das Einrasten aus. Liefert true, wenn der Finger damit erledigt ist.
   */
  const extraFinger = (event: ReactPointerEvent): boolean => {
    if (event.pointerType !== 'touch') return false;
    if (event.isPrimary) {
      pointers.current.clear();
      return false;
    }
    beginPointer(event);
    return true;
  };

  /** Ein Finger scrollt; Tippen und langes Halten entscheiden sich erst später. */
  const beginPan = (
    event: ReactPointerEvent,
    tap: { itemId: string } | 'clear' | null,
    start: Point | null,
  ) => {
    const element = viewport();
    if (!element) return;
    stopGlide();
    beginPointer(event);
    const pan: Extract<Drag, { kind: 'pan' }> = {
      kind: 'pan',
      pointerId: event.pointerId,
      client: { x: event.clientX, y: event.clientY },
      scroll: { x: element.scrollLeft, y: element.scrollTop },
      start,
      tap,
      moved: false,
      timer: null,
      samples: [{ t: performance.now(), x: event.clientX, y: event.clientY }],
    };
    if (start) {
      // Lange still halten: Auswahlrechteck wie mit der Maus.
      pan.timer = setTimeout(() => {
        if (drag.current !== pan || pan.moved) return;
        useSelectionStore.getState().clear();
        drag.current = {
          kind: 'marquee',
          pointerId: pan.pointerId,
          start,
          additive: false,
          touch: true,
        };
        useOverlayStore.getState().begin('marquee');
        navigator.vibrate?.(10);
      }, LONG_PRESS_MS);
    }
    drag.current = pan;
  };

  const endPan = (pan: Extract<Drag, { kind: 'pan' }>) => {
    if (pan.timer) clearTimeout(pan.timer);
    if (!pan.moved) {
      if (pan.tap === 'clear') useSelectionStore.getState().clear();
      else if (pan.tap) {
        const document_ = useEditorStore.getState().document;
        useSelectionStore.getState().select(expandGroups(document_, pageIndex, [pan.tap.itemId]));
      }
      return;
    }
    const element = viewport();
    let velocity = velocityOf(pan.samples, performance.now());
    if (!element || Math.hypot(velocity.x, velocity.y) < 0.1) return;
    let last = performance.now();
    const frame = (now: number) => {
      const step = glideStep(velocity, Math.min(now - last, 50));
      last = now;
      element.scrollLeft -= step.move.x;
      element.scrollTop -= step.move.y;
      velocity = step.velocity;
      glide.current = step.done ? null : requestAnimationFrame(frame);
    };
    glide.current = requestAnimationFrame(frame);
  };

  const onItemPointerDown: CanvasInteraction['onItemPointerDown'] = (event, item) => {
    if (event.button !== 0 && event.pointerType === 'mouse') return;
    const point = toContentMm(event.clientX, event.clientY);
    if (!point) return;
    event.stopPropagation();
    if (extraFinger(event)) return;

    const store = useSelectionStore.getState();
    const additive = event.shiftKey || event.ctrlKey || event.metaKey;
    // Finger auf einem nicht ausgewählten (oder gesperrten) Feld: scrollen, Tippen wählt aus.
    if (
      event.pointerType === 'touch' &&
      !additive &&
      (item.locked || !store.ids.includes(item.id))
    ) {
      beginPan(event, { itemId: item.id }, null);
      return;
    }
    beginPointer(event);
    const document_ = useEditorStore.getState().document;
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
    if (extraFinger(event)) return;
    const additive = event.shiftKey || event.ctrlKey || event.metaKey;
    // Finger auf freiem Papier: scrollen; lange halten zieht ein Auswahlrechteck.
    if (event.pointerType === 'touch' && !additive) {
      beginPan(event, 'clear', point);
      return;
    }
    beginPointer(event);
    if (!additive) useSelectionStore.getState().clear();
    drag.current = { kind: 'marquee', pointerId: event.pointerId, start: point, additive };
    useOverlayStore.getState().begin('marquee');
  };

  const onContextMenu: CanvasInteraction['onContextMenu'] = () => {
    const current = drag.current;
    if (current?.kind === 'marquee' && current.touch) return false;
    if (current?.kind !== 'pan') return true;
    if (current.moved) return false;
    // Finger lange still auf einem Feld oder dem Papier: Menü statt Scrollen.
    if (current.timer) clearTimeout(current.timer);
    drag.current = null;
    if (current.tap === 'clear') useSelectionStore.getState().clear();
    else if (current.tap) {
      const document_ = useEditorStore.getState().document;
      useSelectionStore.getState().select(expandGroups(document_, pageIndex, [current.tap.itemId]));
    }
    return true;
  };

  const onViewportPointerDown: CanvasInteraction['onViewportPointerDown'] = (event) => {
    if (event.pointerType !== 'touch' || drag.current) return;
    if (extraFinger(event)) return;
    beginPan(event, null, null);
  };

  const onPointerMove: CanvasInteraction['onPointerMove'] = (event) => {
    const point = toContentMm(event.clientX, event.clientY);
    if (point) pointer.current = point;
    const current = drag.current;
    if (current?.kind === 'pan' && current.pointerId === event.pointerId) {
      const dx = event.clientX - current.client.x;
      const dy = event.clientY - current.client.y;
      if (!current.moved && Math.hypot(dx, dy) < TOUCH_SLOP_PX) return;
      if (!current.moved && current.timer) clearTimeout(current.timer);
      current.moved = true;
      const element = viewport();
      if (element) {
        element.scrollLeft = current.scroll.x - dx;
        element.scrollTop = current.scroll.y - dy;
      }
      const now = performance.now();
      current.samples = [
        ...current.samples.filter((sample) => sample.t >= now - 100),
        { t: now, x: event.clientX, y: event.clientY },
      ];
      return;
    }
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
      if (current.kind === 'pan') {
        // Abgebrochen (z. B. vom Browser): weder tippen noch nachgleiten.
        if (event.type === 'pointercancel' && current.timer) clearTimeout(current.timer);
        else endPan(current);
        return;
      }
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
    onViewportPointerDown,
    stopGlide,
    onContextMenu,
    onPointerMove,
    onPointerUp,
    lastPointer: () => pointer.current,
    itemsUnderPointer,
    isDragging: () => drag.current !== null,
    dragKind: () => drag.current?.kind ?? null,
    toContentMm,
    cancelDrag: () => {
      const current = drag.current;
      if (current?.kind === 'pan' && current.timer) clearTimeout(current.timer);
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
