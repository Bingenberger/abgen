import type { Mm } from '@abgen/model';
import { mmToPx } from './units.js';
import { rectCenter, rotatedBounds, type Point, type Rect } from './geometry.js';

// ---------------------------------------------------------------------------
// Einstellungen (Benutzereinstellungen, keine Dokumentdaten – Phase 1.3)
// ---------------------------------------------------------------------------

export interface SnapSettings {
  enabled: boolean;
  /** Kanten, Mittelachsen, gleiche Abstände, gleiche Größe, Grundlinie. */
  objects: boolean;
  /** Seitenränder und Aufgabenblöcke des Seitenrahmens. */
  margins: boolean;
  /** Layoutlinien der Seite. */
  guides: boolean;
  grid: { enabled: boolean; step: Mm };
  /** Textfelder auf Schreiblinien einer Lineatur setzen (Schriftgröße und Zeilenabstand passen sich an). */
  lineature: boolean;
  /** Einrastschwelle in Bildschirmpixeln, unabhängig vom Zoom. */
  thresholdPx: { mouse: number; touch: number };
}

export const DEFAULT_SNAP_SETTINGS: SnapSettings = {
  enabled: true,
  objects: true,
  margins: true,
  guides: true,
  grid: { enabled: false, step: 5 },
  lineature: true,
  thresholdPx: { mouse: 6, touch: 12 },
};

export type PointerKind = 'mouse' | 'touch' | 'pen';

/** Einrastschwelle in mm: aus Bildschirmpixeln und Zoom gerechnet. */
export function thresholdMm(
  settings: SnapSettings,
  pointerType: PointerKind,
  zoom: number,
  dpiPxPerMm = mmToPx(1),
): Mm {
  const px = pointerType === 'touch' ? settings.thresholdPx.touch : settings.thresholdPx.mouse;
  return px / (dpiPxPerMm * Math.max(zoom, 0.01));
}

// ---------------------------------------------------------------------------
// Einrastziele
// ---------------------------------------------------------------------------

export type SnapKind =
  'edge' | 'center' | 'baseline' | 'spacing' | 'size' | 'margin' | 'taskBlock' | 'guide' | 'grid';

/** Priorität: Objekte vor Rändern vor Layoutlinien vor Raster. */
export const SNAP_PRIORITY: Record<SnapKind, number> = {
  edge: 0,
  center: 0,
  baseline: 0,
  spacing: 0,
  size: 0,
  margin: 1,
  taskBlock: 1,
  guide: 2,
  grid: 3,
};

export type Axis = 'x' | 'y';

export interface SnapItem {
  id: string;
  rect: Rect;
  rotation?: number;
  /** Grundlinie der ersten Zeile (Text-, Nummerierungs- und Lineaturfelder). */
  baseline?: Mm;
}

export interface SnapContext {
  /** Andere Felder der Seite. */
  others: readonly SnapItem[];
  /** Inhaltsbereich innerhalb der Ränder. */
  content: Rect;
  /** Waagerechte Trennlinien der Aufgabenblöcke des Seitenrahmens. */
  taskBlockLines?: readonly Mm[];
  guides?: readonly { id: string; axis: 'horizontal' | 'vertical'; position: Mm }[];
  settings?: SnapSettings;
}

/** Hilfslinie, die während des Ziehens gezeichnet wird. */
export interface SnapLine {
  axis: Axis;
  position: Mm;
  /** Ausdehnung der Linie auf der anderen Achse. */
  from: Mm;
  to: Mm;
  kind: SnapKind;
  targetIds: string[];
}

/** Abstandsmaß mit mm-Anzeige zwischen zwei Feldern. */
export interface SpacingLabel {
  axis: Axis;
  gap: Mm;
  from: Mm;
  to: Mm;
  /** Position auf der anderen Achse, auf der das Maß gezeichnet wird. */
  at: Mm;
}

export interface SnapOutcome {
  /** Verschiebung, die zusätzlich zur Zeigerbewegung anzuwenden ist. */
  delta: Point;
  lines: SnapLine[];
  spacing: SpacingLabel[];
}

interface Candidate {
  axis: Axis;
  /** Wert am bewegten Feld (z. B. linke Kante). */
  movingValue: Mm;
  /** Zielwert, auf den eingerastet wird. */
  targetValue: Mm;
  kind: SnapKind;
  targetIds: string[];
  /** Ausdehnung der Hilfslinie. */
  extent?: { from: Mm; to: Mm };
  spacing?: SpacingLabel[];
}

const EPSILON = 1e-6;

function bounds(item: SnapItem): Rect {
  return rotatedBounds(item.rect, item.rotation ?? 0);
}

function axisValues(rect: Rect, axis: Axis): { start: Mm; center: Mm; end: Mm } {
  return axis === 'x'
    ? { start: rect.x, center: rect.x + rect.width / 2, end: rect.x + rect.width }
    : { start: rect.y, center: rect.y + rect.height / 2, end: rect.y + rect.height };
}

function otherAxisSpan(rects: readonly Rect[], axis: Axis): { from: Mm; to: Mm } {
  const starts = rects.map((rect) => (axis === 'x' ? rect.y : rect.x));
  const ends = rects.map((rect) => (axis === 'x' ? rect.y + rect.height : rect.x + rect.width));
  return { from: Math.min(...starts), to: Math.max(...ends) };
}

/** Gleiche Abstände: vorhandene Lücken zwischen Feldern einer Achse. */
function existingGaps(rects: readonly Rect[], axis: Axis): Mm[] {
  const sorted = [...rects].sort((a, b) => axisValues(a, axis).start - axisValues(b, axis).start);
  const gaps: Mm[] = [];
  for (let i = 0; i < sorted.length - 1; i += 1) {
    const current = axisValues(sorted[i]!, axis);
    const next = axisValues(sorted[i + 1]!, axis);
    const gap = next.start - current.end;
    if (gap > EPSILON) gaps.push(round1(gap));
  }
  return [...new Set(gaps)];
}

function round1(value: number): number {
  return Math.round(value * 10) / 10;
}

function collectCandidates(
  moving: SnapItem,
  context: SnapContext,
  mode: 'move' | 'resize',
): Candidate[] {
  const settings = context.settings ?? DEFAULT_SNAP_SETTINGS;
  const movingBounds = bounds(moving);
  const candidates: Candidate[] = [];

  const push = (candidate: Candidate) => candidates.push(candidate);

  for (const axis of ['x', 'y'] as Axis[]) {
    const movingValues = axisValues(movingBounds, axis);

    if (settings.objects) {
      for (const other of context.others) {
        if (other.id === moving.id) continue;
        const otherBounds = bounds(other);
        const target = axisValues(otherBounds, axis);
        const extent = otherAxisSpan([movingBounds, otherBounds], axis);

        // Kanten und Mittelachsen
        for (const movingValue of [movingValues.start, movingValues.center, movingValues.end]) {
          for (const [targetValue, kind] of [
            [target.start, 'edge'],
            [target.center, 'center'],
            [target.end, 'edge'],
          ] as [Mm, SnapKind][]) {
            push({ axis, movingValue, targetValue, kind, targetIds: [other.id], extent });
          }
        }

        // Gleiche Breite/Höhe beim Skalieren
        if (mode === 'resize') {
          const otherSize = axis === 'x' ? otherBounds.width : otherBounds.height;
          push({
            axis,
            movingValue: movingValues.end,
            targetValue: movingValues.start + otherSize,
            kind: 'size',
            targetIds: [other.id],
            extent,
          });
        }
      }

      // Textgrundlinie der ersten Zeile
      if (axis === 'y' && moving.baseline !== undefined) {
        for (const other of context.others) {
          if (other.id === moving.id || other.baseline === undefined) continue;
          const otherBounds = bounds(other);
          push({
            axis,
            movingValue: moving.baseline,
            targetValue: other.baseline,
            kind: 'baseline',
            targetIds: [other.id],
            extent: otherAxisSpan([movingBounds, otherBounds], axis),
          });
        }
      }

      // Gleiche Abstände zwischen Feldern, mit mm-Anzeige
      if (mode === 'move') {
        const otherRects = context.others
          .filter((other) => other.id !== moving.id)
          .map((other) => bounds(other));
        for (const gap of existingGaps(otherRects, axis)) {
          for (const other of context.others) {
            if (other.id === moving.id) continue;
            const otherBounds = bounds(other);
            const target = axisValues(otherBounds, axis);
            const extent = otherAxisSpan([movingBounds, otherBounds], axis);
            const center = axis === 'x' ? movingBounds.y : movingBounds.x;
            // rechts bzw. unter dem anderen Feld
            push({
              axis,
              movingValue: movingValues.start,
              targetValue: target.end + gap,
              kind: 'spacing',
              targetIds: [other.id],
              extent,
              spacing: [{ axis, gap, from: target.end, to: target.end + gap, at: center }],
            });
            // links bzw. über dem anderen Feld
            push({
              axis,
              movingValue: movingValues.end,
              targetValue: target.start - gap,
              kind: 'spacing',
              targetIds: [other.id],
              extent,
              spacing: [{ axis, gap, from: target.start - gap, to: target.start, at: center }],
            });
          }
        }
      }
    }

    if (settings.margins) {
      const content = axisValues(context.content, axis);
      const extent = {
        from: axis === 'x' ? context.content.y : context.content.x,
        to:
          axis === 'x'
            ? context.content.y + context.content.height
            : context.content.x + context.content.width,
      };
      for (const movingValue of [movingValues.start, movingValues.center, movingValues.end]) {
        for (const targetValue of [content.start, content.center, content.end]) {
          push({ axis, movingValue, targetValue, kind: 'margin', targetIds: [], extent });
        }
      }
      if (axis === 'y') {
        for (const line of context.taskBlockLines ?? []) {
          for (const movingValue of [movingValues.start, movingValues.end]) {
            push({
              axis,
              movingValue,
              targetValue: line,
              kind: 'taskBlock',
              targetIds: [],
              extent,
            });
          }
        }
      }
    }

    if (settings.guides) {
      for (const guide of context.guides ?? []) {
        const guideAxis: Axis = guide.axis === 'vertical' ? 'x' : 'y';
        if (guideAxis !== axis) continue;
        const extent = {
          from: axis === 'x' ? context.content.y : context.content.x,
          to:
            axis === 'x'
              ? context.content.y + context.content.height
              : context.content.x + context.content.width,
        };
        for (const movingValue of [movingValues.start, movingValues.center, movingValues.end]) {
          push({
            axis,
            movingValue,
            targetValue: guide.position,
            kind: 'guide',
            targetIds: [guide.id],
            extent,
          });
        }
      }
    }

    if (settings.grid.enabled && settings.grid.step > 0) {
      const step = settings.grid.step;
      for (const movingValue of [movingValues.start, movingValues.end]) {
        const snapped = Math.round(movingValue / step) * step;
        push({
          axis,
          movingValue,
          targetValue: snapped,
          kind: 'grid',
          targetIds: [],
          extent: {
            from: axis === 'x' ? context.content.y : context.content.x,
            to:
              axis === 'x'
                ? context.content.y + context.content.height
                : context.content.x + context.content.width,
          },
        });
      }
    }
  }

  return candidates;
}

/** Reihenfolge bei gleichem Abstand: Kanten sind sprechender als Mittelachsen. */
const KIND_RANK: Record<SnapKind, number> = {
  edge: 0,
  baseline: 1,
  center: 2,
  size: 3,
  spacing: 4,
  margin: 0,
  taskBlock: 1,
  guide: 0,
  grid: 0,
};

/** Bester Kandidat je Achse: höchste Priorität zuerst, darin der nächstliegende. */
function pickBest(candidates: Candidate[], axis: Axis, threshold: Mm): Candidate | null {
  const inRange = candidates
    .filter((candidate) => candidate.axis === axis)
    .map((candidate) => ({
      candidate,
      distance: Math.abs(candidate.targetValue - candidate.movingValue),
    }))
    .filter(({ distance }) => distance <= threshold + EPSILON);
  if (inRange.length === 0) return null;
  const bestPriority = Math.min(...inRange.map(({ candidate }) => SNAP_PRIORITY[candidate.kind]));
  const samePriority = inRange.filter(
    ({ candidate }) => SNAP_PRIORITY[candidate.kind] === bestPriority,
  );
  samePriority.sort((a, b) =>
    Math.abs(a.distance - b.distance) < EPSILON
      ? KIND_RANK[a.candidate.kind] - KIND_RANK[b.candidate.kind]
      : a.distance - b.distance,
  );
  return samePriority[0]!.candidate;
}

function toOutcome(
  best: { x: Candidate | null; y: Candidate | null },
  axisLock?: Axis | null,
): SnapOutcome {
  const delta: Point = { x: 0, y: 0 };
  const lines: SnapLine[] = [];
  const spacing: SpacingLabel[] = [];
  for (const axis of ['x', 'y'] as Axis[]) {
    if (axisLock && axisLock !== axis) continue;
    const candidate = best[axis];
    if (!candidate) continue;
    const shift = candidate.targetValue - candidate.movingValue;
    delta[axis] = round1(shift);
    lines.push({
      axis,
      position: round1(candidate.targetValue),
      from: candidate.extent?.from ?? 0,
      to: candidate.extent?.to ?? 0,
      kind: candidate.kind,
      targetIds: candidate.targetIds,
    });
    spacing.push(...(candidate.spacing ?? []));
  }
  return { delta, lines, spacing };
}

export interface SnapMoveInput {
  /** Feld in der Lage, die der Zeiger vorgibt (ohne Einrasten). */
  moving: SnapItem;
  context: SnapContext;
  pointerType?: PointerKind;
  zoom?: number;
  /** Umschalt: Bewegung auf eine Achse beschränken. */
  axisLock?: Axis | null;
  /** Alt bzw. zweiter Finger: Einrasten vorübergehend aus. */
  suspended?: boolean;
}

const EMPTY: SnapOutcome = { delta: { x: 0, y: 0 }, lines: [], spacing: [] };

/** Einrasten beim Verschieben (Phase 1.3). */
export function snapMove(input: SnapMoveInput): SnapOutcome {
  const settings = input.context.settings ?? DEFAULT_SNAP_SETTINGS;
  if (!settings.enabled || input.suspended) return EMPTY;
  const threshold = thresholdMm(settings, input.pointerType ?? 'mouse', input.zoom ?? 1);
  const candidates = collectCandidates(input.moving, input.context, 'move');
  return toOutcome(
    {
      x: pickBest(candidates, 'x', threshold),
      y: pickBest(candidates, 'y', threshold),
    },
    input.axisLock ?? null,
  );
}

export type ResizeHandle = 'nw' | 'n' | 'ne' | 'e' | 'se' | 's' | 'sw' | 'w';

export interface SnapResizeInput extends Omit<SnapMoveInput, 'axisLock'> {
  handle: ResizeHandle;
}

/**
 * Einrasten beim Skalieren: wirkt nur auf die Kanten, die der Anfasser bewegt,
 * und berücksichtigt zusätzlich gleiche Breite/Höhe.
 */
export function snapResize(input: SnapResizeInput): SnapOutcome {
  const settings = input.context.settings ?? DEFAULT_SNAP_SETTINGS;
  if (!settings.enabled || input.suspended) return EMPTY;
  const threshold = thresholdMm(settings, input.pointerType ?? 'mouse', input.zoom ?? 1);
  const candidates = collectCandidates(input.moving, input.context, 'resize');
  const movingBounds = bounds(input.moving);
  const horizontal = input.handle.includes('w')
    ? movingBounds.x
    : input.handle.includes('e')
      ? movingBounds.x + movingBounds.width
      : null;
  const vertical = input.handle.includes('n')
    ? movingBounds.y
    : input.handle.includes('s')
      ? movingBounds.y + movingBounds.height
      : null;

  const relevant = candidates.filter((candidate) => {
    if (candidate.kind === 'spacing') return false;
    const value = candidate.axis === 'x' ? horizontal : vertical;
    if (value === null) return false;
    if (candidate.kind === 'size') return true;
    return Math.abs(candidate.movingValue - value) < EPSILON;
  });

  return toOutcome({
    x: pickBest(relevant, 'x', threshold),
    y: pickBest(relevant, 'y', threshold),
  });
}

export const ROTATION_STEP = 15;

/** Drehen rastet in 15°-Schritten ein; `suspended` dreht frei. */
export function snapRotation(
  degrees: number,
  options: { suspended?: boolean; step?: number; tolerance?: number } = {},
): number {
  const step = options.step ?? ROTATION_STEP;
  if (options.suspended || step <= 0) return normalizeAngle(degrees);
  const tolerance = options.tolerance ?? step / 2;
  const snapped = Math.round(degrees / step) * step;
  return normalizeAngle(Math.abs(snapped - degrees) <= tolerance ? snapped : degrees);
}

/** Winkel in [0, 360). */
export function normalizeAngle(degrees: number): number {
  const value = degrees % 360;
  return round1(value < 0 ? value + 360 : value);
}

/**
 * Grundlinie der ersten Zeile, grob aus der Schriftgröße geschätzt
 * (Oberlänge ≈ 80 % der Schriftgröße). Dient nur dem Einrasten.
 */
export function firstBaseline(rect: Rect, fontSizePt: number, paddingMm = 0): Mm {
  const ascentMm = (fontSizePt / 72) * 25.4 * 0.8;
  return round1(rect.y + paddingMm + ascentMm);
}

/** Mittelpunkt eines Feldes – für Drehungen und Abstandsmaße. */
export function itemCenter(item: SnapItem): Point {
  return rectCenter(bounds(item));
}
