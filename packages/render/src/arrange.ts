import type { Mm } from '@abgen/model';
import { boundingBox, type Rect } from './geometry.js';

export type AlignMode = 'left' | 'hcenter' | 'right' | 'top' | 'vcenter' | 'bottom';
export type DistributeMode = 'centers' | 'gaps';
export type MatchSizeMode = 'width' | 'height' | 'both';

export interface Placed {
  id: string;
  rect: Rect;
}

/** Ausrichten an der gemeinsamen Hülle der Auswahl (Phase 1.4). */
export function alignItems(items: readonly Placed[], mode: AlignMode): Placed[] {
  const hull = boundingBox(items.map((item) => item.rect));
  if (!hull || items.length < 2) return items.map((item) => ({ ...item }));
  return items.map(({ id, rect }) => {
    const next = { ...rect };
    switch (mode) {
      case 'left':
        next.x = hull.x;
        break;
      case 'hcenter':
        next.x = round1(hull.x + (hull.width - rect.width) / 2);
        break;
      case 'right':
        next.x = round1(hull.x + hull.width - rect.width);
        break;
      case 'top':
        next.y = hull.y;
        break;
      case 'vcenter':
        next.y = round1(hull.y + (hull.height - rect.height) / 2);
        break;
      case 'bottom':
        next.y = round1(hull.y + hull.height - rect.height);
        break;
    }
    return { id, rect: next };
  });
}

/**
 * Verteilen: `centers` setzt gleiche Abstände der Mittelpunkte,
 * `gaps` gleiche Lücken zwischen den Feldern. Die äußeren Felder bleiben stehen.
 */
export function distributeItems(
  items: readonly Placed[],
  axis: 'x' | 'y',
  mode: DistributeMode = 'gaps',
): Placed[] {
  if (items.length < 3) return items.map((item) => ({ ...item }));
  const size = (rect: Rect) => (axis === 'x' ? rect.width : rect.height);
  const start = (rect: Rect) => (axis === 'x' ? rect.x : rect.y);
  const sorted = [...items].sort((a, b) => start(a.rect) - start(b.rect));
  const first = sorted[0]!;
  const last = sorted[sorted.length - 1]!;
  const result = new Map(sorted.map((item) => [item.id, { ...item, rect: { ...item.rect } }]));

  if (mode === 'centers') {
    const firstCenter = start(first.rect) + size(first.rect) / 2;
    const lastCenter = start(last.rect) + size(last.rect) / 2;
    const step = (lastCenter - firstCenter) / (sorted.length - 1);
    sorted.forEach((item, index) => {
      if (index === 0 || index === sorted.length - 1) return;
      const center = firstCenter + step * index;
      const next = result.get(item.id)!;
      const value = round1(center - size(item.rect) / 2);
      if (axis === 'x') next.rect.x = value;
      else next.rect.y = value;
    });
  } else {
    const span = start(last.rect) + size(last.rect) - start(first.rect);
    const used = sorted.reduce((sum, item) => sum + size(item.rect), 0);
    const gap = (span - used) / (sorted.length - 1);
    let cursor = start(first.rect) + size(first.rect) + gap;
    sorted.forEach((item, index) => {
      if (index === 0 || index === sorted.length - 1) return;
      const next = result.get(item.id)!;
      const value = round1(cursor);
      if (axis === 'x') next.rect.x = value;
      else next.rect.y = value;
      cursor += size(item.rect) + gap;
    });
  }

  return items.map((item) => result.get(item.id) ?? { ...item });
}

/** Größe angleichen; Vorbild ist `referenceId` oder das erste Feld. */
export function matchSize(
  items: readonly Placed[],
  mode: MatchSizeMode,
  referenceId?: string,
): Placed[] {
  const reference = items.find((item) => item.id === referenceId) ?? items[0];
  if (!reference || items.length < 2) return items.map((item) => ({ ...item }));
  return items.map(({ id, rect }) => ({
    id,
    rect: {
      ...rect,
      width: mode === 'height' ? rect.width : reference.rect.width,
      height: mode === 'width' ? rect.height : reference.rect.height,
    },
  }));
}

export type ZOrderCommand = 'forward' | 'backward' | 'front' | 'back';

/**
 * Ebenen verschieben. `ids` ist die Reihenfolge der Seite (hinten → vorne),
 * `selected` die ausgewählten Felder.
 */
export function reorder(
  ids: readonly string[],
  selected: readonly string[],
  command: ZOrderCommand,
): string[] {
  const picked = new Set(selected);
  const result = [...ids];

  switch (command) {
    case 'front': {
      const kept = result.filter((id) => !picked.has(id));
      return [...kept, ...result.filter((id) => picked.has(id))];
    }
    case 'back': {
      const kept = result.filter((id) => !picked.has(id));
      return [...result.filter((id) => picked.has(id)), ...kept];
    }
    case 'forward': {
      for (let i = result.length - 2; i >= 0; i -= 1) {
        const current = result[i]!;
        const next = result[i + 1]!;
        if (picked.has(current) && !picked.has(next)) {
          result[i] = next;
          result[i + 1] = current;
        }
      }
      return result;
    }
    case 'backward': {
      for (let i = 1; i < result.length; i += 1) {
        const current = result[i]!;
        const previous = result[i - 1]!;
        if (picked.has(current) && !picked.has(previous)) {
          result[i] = previous;
          result[i - 1] = current;
        }
      }
      return result;
    }
  }
}

/** Verschiebt ein Element der Ebenenliste an eine neue Stelle (Drag & Drop). */
export function moveInOrder(ids: readonly string[], id: string, toIndex: number): string[] {
  const from = ids.indexOf(id);
  if (from < 0) return [...ids];
  const result = [...ids];
  result.splice(from, 1);
  result.splice(Math.max(0, Math.min(result.length, toIndex)), 0, id);
  return result;
}

/** Versatz beim Duplizieren und Einfügen, damit die Kopie sichtbar wird. */
export const PASTE_OFFSET: Mm = 5;

function round1(value: number): number {
  return Math.round(value * 10) / 10;
}
