import type { Mm } from '@abgen/model';
import { degToRad, radToDeg, rectCenter, rotatePoint, type Point, type Rect } from './geometry.js';
import type { ResizeHandle } from './snapping.js';

/** Kleinste Feldgröße, damit ein Feld greifbar bleibt. */
export const MIN_ITEM_SIZE: Mm = 3;

/** Schrittweite der Pfeiltasten (Phase 1.4). */
export function arrowStep(withShift: boolean): Mm {
  return withShift ? 5 : 1;
}

export function applyMove(rect: Rect, delta: Point): Rect {
  return { ...rect, x: round1(rect.x + delta.x), y: round1(rect.y + delta.y) };
}

/** Umschalt beim Ziehen: Bewegung auf die dominierende Achse beschränken. */
export function dominantAxis(delta: Point): 'x' | 'y' {
  return Math.abs(delta.x) >= Math.abs(delta.y) ? 'x' : 'y';
}

export function constrainToAxis(delta: Point, axis: 'x' | 'y' | null): Point {
  if (!axis) return delta;
  return axis === 'x' ? { x: delta.x, y: 0 } : { x: 0, y: delta.y };
}

/** Vektor in das Koordinatensystem eines gedrehten Feldes drehen. */
export function rotateVector(vector: Point, degrees: number): Point {
  if (degrees === 0) return { ...vector };
  const angle = degToRad(degrees);
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  return { x: vector.x * cos - vector.y * sin, y: vector.x * sin + vector.y * cos };
}

/** Ecke bzw. Kantenmitte, die beim Skalieren an ihrem Platz bleibt. */
function anchorOffset(rect: Rect, handle: ResizeHandle): Point {
  const half = { x: rect.width / 2, y: rect.height / 2 };
  const x = handle.includes('w') ? half.x : handle.includes('e') ? -half.x : 0;
  const y = handle.includes('n') ? half.y : handle.includes('s') ? -half.y : 0;
  return { x, y };
}

export interface ResizeOptions {
  /** Seitenverhältnis halten (Umschalt). */
  keepAspect?: boolean;
  minSize?: Mm;
  /** Symmetrisch um die Mitte skalieren (Strg). */
  fromCenter?: boolean;
}

/**
 * Skalieren an einem Anfasser. `delta` ist die Zeigerbewegung in
 * Blattkoordinaten; bei gedrehten Feldern wird in die lokalen Achsen gerechnet,
 * damit die gegenüberliegende Ecke an ihrem Platz bleibt.
 */
export function applyResize(
  rect: Rect,
  handle: ResizeHandle,
  delta: Point,
  rotation = 0,
  options: ResizeOptions = {},
): Rect {
  const minSize = options.minSize ?? MIN_ITEM_SIZE;
  const local = rotateVector(delta, -rotation);
  const factor = options.fromCenter ? 2 : 1;

  let width = rect.width;
  let height = rect.height;
  if (handle.includes('e')) width = rect.width + local.x * factor;
  if (handle.includes('w')) width = rect.width - local.x * factor;
  if (handle.includes('s')) height = rect.height + local.y * factor;
  if (handle.includes('n')) height = rect.height - local.y * factor;

  if (options.keepAspect && rect.width > 0 && rect.height > 0) {
    const aspect = rect.width / rect.height;
    const horizontal = handle.includes('e') || handle.includes('w');
    const vertical = handle.includes('n') || handle.includes('s');
    if (horizontal && vertical) {
      const scale = Math.max(width / rect.width, height / rect.height);
      width = rect.width * scale;
      height = rect.height * scale;
    } else if (horizontal) {
      height = width / aspect;
    } else if (vertical) {
      width = height * aspect;
    }
  }

  width = Math.max(minSize, round1(width));
  height = Math.max(minSize, round1(height));

  const center = rectCenter(rect);
  if (options.fromCenter) {
    return { x: round1(center.x - width / 2), y: round1(center.y - height / 2), width, height };
  }

  // Ankerpunkt in Blattkoordinaten festhalten.
  const oldOffset = anchorOffset(rect, handle);
  const anchorWorld = {
    x: center.x + rotateVector(oldOffset, rotation).x,
    y: center.y + rotateVector(oldOffset, rotation).y,
  };
  const newOffset = anchorOffset({ ...rect, width, height }, handle);
  const rotatedNewOffset = rotateVector(newOffset, rotation);
  const newCenter = {
    x: anchorWorld.x - rotatedNewOffset.x,
    y: anchorWorld.y - rotatedNewOffset.y,
  };
  return {
    x: round1(newCenter.x - width / 2),
    y: round1(newCenter.y - height / 2),
    width,
    height,
  };
}

/** Winkel vom Feldmittelpunkt zum Zeiger, 0° = nach oben. */
export function pointerAngle(center: Point, pointer: Point): number {
  return radToDeg(Math.atan2(pointer.x - center.x, center.y - pointer.y));
}

/**
 * Neue Drehung aus Zeigerposition: `startAngle` ist der Zeigerwinkel beim
 * Greifen, `startRotation` die Drehung des Feldes zu diesem Zeitpunkt.
 */
export function rotationFromPointer(
  center: Point,
  pointer: Point,
  startAngle: number,
  startRotation: number,
): number {
  return startRotation + (pointerAngle(center, pointer) - startAngle);
}

/** Ecke eines gedrehten Feldes in Blattkoordinaten (für Anfasser). */
export function handlePosition(rect: Rect, handle: ResizeHandle, rotation = 0): Point {
  const center = rectCenter(rect);
  const offset = anchorOffset(rect, handle);
  // anchorOffset zeigt zur gegenüberliegenden Seite, daher umdrehen.
  const local = { x: -offset.x, y: -offset.y };
  const rotated = rotateVector(local, rotation);
  return { x: round1(center.x + rotated.x), y: round1(center.y + rotated.y) };
}

/** Anfasser des Dreh-Griffs, `distance` mm über der Oberkante. */
export function rotateHandlePosition(rect: Rect, rotation = 0, distance: Mm = 8): Point {
  const center = rectCenter(rect);
  const point = { x: center.x, y: rect.y - distance };
  return rotatePoint(point, center, rotation);
}

export const RESIZE_HANDLES: ResizeHandle[] = ['nw', 'n', 'ne', 'e', 'se', 's', 'sw', 'w'];

function round1(value: number): number {
  return Math.round(value * 10) / 10;
}
