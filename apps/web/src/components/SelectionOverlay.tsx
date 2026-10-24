import type { PointerEvent as ReactPointerEvent } from 'react';
import { isRotatable, type Item } from '@abgen/model';
import {
  cssMm,
  handlePosition,
  RESIZE_HANDLES,
  rotateHandlePosition,
  type Rect,
  type ResizeHandle,
} from '@abgen/render';

/** Sichtbare Größe und Trefferfläche der Anfasser in Bildschirmpixeln. */
const HANDLE_VISUAL_PX = 12;
const HANDLE_TOUCH_PX = 44;

export interface SelectionOverlayProps {
  items: Item[];
  hull: Rect | null;
  zoom: number;
  rotationHint: number | null;
  onHandlePointerDown(event: ReactPointerEvent, handle: ResizeHandle, item: Item): void;
  onRotatePointerDown(event: ReactPointerEvent, item: Item): void;
}

const HANDLE_CURSOR: Record<ResizeHandle, string> = {
  nw: 'nwse-resize',
  n: 'ns-resize',
  ne: 'nesw-resize',
  e: 'ew-resize',
  se: 'nwse-resize',
  s: 'ns-resize',
  sw: 'nesw-resize',
  w: 'ew-resize',
};

/**
 * Auswahlrahmen mit Anfassern. Die Anfasser behalten unabhängig vom Zoom ihre
 * Bildschirmgröße; auf Touch sind sie mindestens 44 px groß (Phase 1.2).
 */
export function SelectionOverlay({
  items,
  hull,
  zoom,
  rotationHint,
  onHandlePointerDown,
  onRotatePointerDown,
}: SelectionOverlayProps) {
  if (items.length === 0 || !hull) return null;
  const single = items.length === 1 ? items[0]! : null;
  const rect = single
    ? { x: single.x, y: single.y, width: single.width, height: single.height }
    : hull;
  const rotation = single?.rotation ?? 0;
  const locked = items.every((item) => item.locked);
  const visual = HANDLE_VISUAL_PX / zoom;
  const touch = HANDLE_TOUCH_PX / zoom;

  return (
    <div className="selection-layer" aria-hidden="true">
      {items.map((item) => (
        <div
          key={item.id}
          className="selection-outline"
          style={{
            left: cssMm(item.x),
            top: cssMm(item.y),
            width: cssMm(item.width),
            height: cssMm(item.height),
            transform: item.rotation ? `rotate(${item.rotation}deg)` : undefined,
            borderWidth: `${1 / zoom}px`,
          }}
        />
      ))}

      {items.length > 1 ? (
        <div
          className="selection-hull"
          style={{
            left: cssMm(hull.x),
            top: cssMm(hull.y),
            width: cssMm(hull.width),
            height: cssMm(hull.height),
            borderWidth: `${1 / zoom}px`,
          }}
        />
      ) : null}

      {locked
        ? null
        : RESIZE_HANDLES.map((handle) => {
            const position = handlePosition(rect, handle, rotation);
            return (
              <button
                key={handle}
                type="button"
                className="handle"
                data-handle={handle}
                style={{
                  left: cssMm(position.x),
                  top: cssMm(position.y),
                  width: `${touch}px`,
                  height: `${touch}px`,
                  cursor: HANDLE_CURSOR[handle],
                  // Sichtbarer Punkt in der Mitte der Trefferfläche
                  ['--handle-size' as string]: `${visual}px`,
                }}
                aria-label={`Größe ändern (${handle})`}
                onPointerDown={(event) => onHandlePointerDown(event, handle, single ?? items[0]!)}
              />
            );
          })}

      {single && !locked && isRotatable(single) ? (
        <button
          type="button"
          className="handle handle-rotate"
          style={{
            left: cssMm(rotateHandlePosition(rect, rotation).x),
            top: cssMm(rotateHandlePosition(rect, rotation).y),
            width: `${touch}px`,
            height: `${touch}px`,
            ['--handle-size' as string]: `${visual}px`,
          }}
          aria-label="Drehen"
          onPointerDown={(event) => onRotatePointerDown(event, single)}
        />
      ) : null}

      {rotationHint !== null ? (
        <span
          className="rotation-hint"
          style={{ left: cssMm(rect.x + rect.width / 2), top: cssMm(rect.y - 12) }}
        >
          {rotationHint.toFixed(0)}°
        </span>
      ) : null}
    </div>
  );
}
