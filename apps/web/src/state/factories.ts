import {
  emptyRichText,
  newId,
  type Grade,
  type Item,
  type ShapeItem,
  type TableCell,
} from '@abgen/model';
import type { Rect } from '@abgen/render';

/** Feldtypen, die die Werkzeugleiste in Phase 2 anbietet. */
export type ToolType =
  'text' | 'bubble' | 'linedText' | 'table' | 'numbering' | 'image' | 'shape' | 'grid';

export interface ToolDefaults {
  /** Standardgröße in mm. */
  size: { width: number; height: number };
}

export const TOOL_DEFAULTS: Record<ToolType, ToolDefaults> = {
  text: { size: { width: 80, height: 20 } },
  bubble: { size: { width: 55, height: 35 } },
  linedText: { size: { width: 170, height: 48 } },
  table: { size: { width: 90, height: 30 } },
  numbering: { size: { width: 10, height: 10 } },
  image: { size: { width: 40, height: 40 } },
  shape: { size: { width: 40, height: 30 } },
  grid: { size: { width: 60, height: 30 } },
};

export interface CreateItemOptions {
  /** Form für das Formwerkzeug. */
  shapeKind?: ShapeItem['kind'];
  /** Klassenstufe der Lineatur. */
  grade?: Grade;
  /** Asset für ein Bildfeld. */
  assetId?: string;
  /** Darstellung des Karofelds. */
  display?: Extract<Item, { type: 'grid' }>['display'];
}

function emptyCell(): TableCell {
  return {
    content: emptyRichText(''),
    borders: {
      top: { kind: 'line', weight: 0.3 },
      right: { kind: 'line', weight: 0.3 },
      bottom: { kind: 'line', weight: 0.3 },
      left: { kind: 'line', weight: 0.3 },
    },
  };
}

/** Neues Feld mit sinnvollen Vorgaben (Phase 2). */
export function createItemOfType(
  type: ToolType,
  rect: Rect,
  options: CreateItemOptions = {},
): Item {
  const base = {
    id: newId(),
    x: round1(rect.x),
    y: round1(rect.y),
    width: round1(rect.width),
    height: round1(rect.height),
    rotation: 0,
    locked: false,
  };

  switch (type) {
    case 'text':
      return { ...base, type: 'text', content: emptyRichText(''), effects: [], padding: 1 };

    case 'bubble':
      return {
        ...base,
        type: 'bubble',
        content: emptyRichText(''),
        effects: [],
        padding: 2,
        shape: 'speech',
        tail: { x: round1(base.width * 0.2), y: round1(base.height - 0.5) },
        fillBackground: true,
      };

    case 'linedText':
      return {
        ...base,
        type: 'linedText',
        grade: options.grade ?? 1,
        lineHeightPercent: 100,
        ratio: '1:2:1',
        highlightMainRow: false,
        content: emptyRichText(''),
        effects: [],
      };

    case 'table': {
      const cols = 3;
      const rows = 2;
      return {
        ...base,
        type: 'table',
        rows: Array.from({ length: rows }, () => round1(base.height / rows)),
        cols: Array.from({ length: cols }, () => round1(base.width / cols)),
        cells: Array.from({ length: rows }, () => Array.from({ length: cols }, () => emptyCell())),
        padding: 1,
      };
    }

    case 'numbering':
      return { ...base, type: 'numbering', auto: true, format: 'n.' };

    case 'image':
      return {
        ...base,
        type: 'image',
        assetId: options.assetId ?? '',
        crop: { top: 0, right: 0, bottom: 0, left: 0 },
        flip: { horizontal: false, vertical: false },
        whiteToTransparent: false,
        opacity: 1,
        style: 'color',
      };

    case 'shape':
      return {
        ...base,
        type: 'shape',
        kind: options.shapeKind ?? 'rect',
        stroke: { color: '#1a1a1a', weight: 0.4 },
        fill: { kind: 'none' },
        params: defaultShapeParams(options.shapeKind ?? 'rect'),
      };

    case 'grid':
      return {
        ...base,
        type: 'grid',
        cellWidth: 10,
        cellHeight: 10,
        display: options.display ?? 'squares',
        cells: [],
        stroke: { color: '#6b7280', weight: 0.25 },
      };
  }
}

export function defaultShapeParams(kind: ShapeItem['kind']): Record<string, number> {
  switch (kind) {
    case 'roundRect':
      return { radius: 3 };
    case 'polygon':
      return { sides: 6 };
    case 'star':
      return { points: 5, innerRatio: 0.45 };
    case 'fractionCircle':
      return { segments: 4, filled: 1 };
    default:
      return {};
  }
}

function round1(value: number): number {
  return Math.round(value * 10) / 10;
}
