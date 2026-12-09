import { useRef } from 'react';
import type { PointerEvent as ReactPointerEvent } from 'react';
import { clampZoom } from '@abgen/render';
import { useViewStore } from '../state/viewStore.js';
import type { DragKind } from './useCanvasInteraction.js';

export interface PinchZoom {
  onPointerDown(event: ReactPointerEvent): void;
  onPointerMove(event: ReactPointerEvent): void;
  onPointerUp(event: ReactPointerEvent): void;
  /** Läuft gerade eine Zwei-Finger-Geste? */
  active(): boolean;
}

interface PinchState {
  pointers: [number, number];
  distance: number;
  zoom: number;
  /** Punkt zwischen den Fingern beim Aufsetzen, in Koordinaten des Inhalts bei Zoom 1. */
  anchor: { x: number; y: number };
}

const distanceOf = (a: { x: number; y: number }, b: { x: number; y: number }) =>
  Math.hypot(a.x - b.x, a.y - b.y);
const middleOf = (a: { x: number; y: number }, b: { x: number; y: number }) => ({
  x: (a.x + b.x) / 2,
  y: (a.y + b.y) / 2,
});

export interface PinchZoomOptions {
  /** Art des laufenden Zeigervorgangs. */
  dragKind(): DragKind | null;
  /** Ein begonnenes Auswahlrechteck oder Scrollen abbrechen, wenn die Geste übernimmt. */
  cancelDrag(): void;
  /** Der scrollbare Bereich mit allen Seiten. */
  viewport(): HTMLElement | null;
}

/** Vorgänge, die ein zweiter Finger in Zoomen und Verschieben verwandelt. */
const YIELDS: readonly (DragKind | null)[] = [null, 'marquee', 'pan'];

/**
 * Zoomen und Verschieben mit zwei Fingern (Phase 1.1). Die Stelle zwischen den
 * Fingern bleibt unter den Fingern. Ein zweiter Finger während eines
 * Ziehvorgangs setzt dagegen nur das Einrasten aus (Phase 1.3): die Geste
 * startet deshalb nur, wenn kein Feld bewegt, skaliert oder gedreht wird.
 */
export function usePinchZoom({ dragKind, cancelDrag, viewport }: PinchZoomOptions): PinchZoom {
  const points = useRef(new Map<number, { x: number; y: number }>());
  const pinch = useRef<PinchState | null>(null);

  return {
    onPointerDown: (event) => {
      if (event.pointerType === 'mouse') return;
      points.current.set(event.pointerId, { x: event.clientX, y: event.clientY });
      const ids = [...points.current.keys()];
      const kind = dragKind();
      if (ids.length === 2 && YIELDS.includes(kind) && !pinch.current) {
        if (kind !== null) cancelDrag();
        const [first, second] = ids as [number, number];
        const a = points.current.get(first)!;
        const b = points.current.get(second)!;
        const zoom = useViewStore.getState().zoom;
        const element = viewport();
        const middle = middleOf(a, b);
        const bounds = element?.getBoundingClientRect();
        pinch.current = {
          pointers: [first, second],
          distance: distanceOf(a, b),
          zoom,
          anchor:
            element && bounds
              ? {
                  x: (middle.x - bounds.left + element.scrollLeft) / zoom,
                  y: (middle.y - bounds.top + element.scrollTop) / zoom,
                }
              : { x: 0, y: 0 },
        };
      }
    },

    onPointerMove: (event) => {
      if (event.pointerType === 'mouse') return;
      if (!points.current.has(event.pointerId)) return;
      points.current.set(event.pointerId, { x: event.clientX, y: event.clientY });
      const state = pinch.current;
      if (!state) return;
      const [first, second] = state.pointers;
      const a = points.current.get(first);
      const b = points.current.get(second);
      if (!a || !b || state.distance === 0) return;
      const zoom = clampZoom((state.zoom * distanceOf(a, b)) / state.distance);
      useViewStore.getState().setZoom(zoom);
      const element = viewport();
      if (!element) return;
      const middle = middleOf(a, b);
      const bounds = element.getBoundingClientRect();
      const place = () => {
        element.scrollLeft = state.anchor.x * zoom - (middle.x - bounds.left);
        element.scrollTop = state.anchor.y * zoom - (middle.y - bounds.top);
      };
      // Bei geändertem Zoom erst nach dem Neuzeichnen scrollen.
      if (zoom === state.zoom) place();
      else requestAnimationFrame(place);
    },

    onPointerUp: (event) => {
      points.current.delete(event.pointerId);
      if (points.current.size < 2) pinch.current = null;
    },

    active: () => pinch.current !== null,
  };
}
