import { useRef } from 'react';
import type { PointerEvent as ReactPointerEvent } from 'react';
import { clampZoom } from '@abgen/render';
import { useViewStore } from '../state/viewStore.js';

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
}

const distanceOf = (a: { x: number; y: number }, b: { x: number; y: number }) =>
  Math.hypot(a.x - b.x, a.y - b.y);

export interface PinchZoomOptions {
  /** Art des laufenden Zeigervorgangs. */
  dragKind(): 'move' | 'resize' | 'rotate' | 'marquee' | 'guide' | 'tail' | null;
  /** Ein begonnenes Auswahlrechteck abbrechen, wenn die Geste übernimmt. */
  cancelDrag(): void;
}

/**
 * Zoom mit zwei Fingern (Phase 1.1). Ein zweiter Finger während eines
 * Ziehvorgangs setzt dagegen nur das Einrasten aus (Phase 1.3): die Geste
 * startet deshalb nur, wenn kein Feld bewegt, skaliert oder gedreht wird.
 * Ein gerade begonnenes Auswahlrechteck wird verworfen.
 */
export function usePinchZoom({ dragKind, cancelDrag }: PinchZoomOptions): PinchZoom {
  const points = useRef(new Map<number, { x: number; y: number }>());
  const pinch = useRef<PinchState | null>(null);

  return {
    onPointerDown: (event) => {
      if (event.pointerType === 'mouse') return;
      points.current.set(event.pointerId, { x: event.clientX, y: event.clientY });
      const ids = [...points.current.keys()];
      const kind = dragKind();
      const blocked = kind !== null && kind !== 'marquee';
      if (ids.length === 2 && !blocked && !pinch.current) {
        if (kind === 'marquee') cancelDrag();
        const [first, second] = ids as [number, number];
        pinch.current = {
          pointers: [first, second],
          distance: distanceOf(points.current.get(first)!, points.current.get(second)!),
          zoom: useViewStore.getState().zoom,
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
      useViewStore.getState().setZoom(clampZoom((state.zoom * distanceOf(a, b)) / state.distance));
    },

    onPointerUp: (event) => {
      points.current.delete(event.pointerId);
      if (points.current.size < 2) pinch.current = null;
    },

    active: () => pinch.current !== null,
  };
}
