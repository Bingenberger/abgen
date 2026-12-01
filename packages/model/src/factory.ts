import { newId } from './common.js';
import { CURRENT_SCHEMA_VERSION, PAGE_SIZES, type WorksheetDocument } from './document.js';
import { DEFAULT_FONT } from './fonts.js';
import type { Page, PageFrame } from './page.js';

export interface NewDocumentOptions {
  title?: string;
  authorId?: string;
  seed?: number;
  now?: Date;
  size?: { width: number; height: number };
  orientation?: 'portrait' | 'landscape';
}

/** Standard-Seitenrahmen „Standard“ mit Name- und Datumsfeld. */
export function defaultFrame(id: string = newId()): PageFrame {
  return {
    id,
    name: 'Standard',
    header: [
      {
        blocks: [
          { kind: 'name', label: 'Name:' },
          { kind: 'date', label: 'Datum:' },
        ],
      },
    ],
    footer: [],
    taskBlocks: 1,
    pointsColumn: { enabled: false, sumInFooter: false },
    lines: [],
    font: { family: 'andika' },
    fontSize: 12,
  };
}

export function emptyPage(frameId?: string): Page {
  return {
    id: newId(),
    ...(frameId ? { frameId } : {}),
    items: [],
    guides: [],
  };
}

/** Leeres Arbeitsblatt im A4-Hochformat. */
export function createDocument(options: NewDocumentOptions = {}): WorksheetDocument {
  const now = (options.now ?? new Date()).toISOString();
  const frame = defaultFrame();
  return {
    schemaVersion: CURRENT_SCHEMA_VERSION,
    id: newId(),
    meta: {
      title: options.title ?? 'Neues Arbeitsblatt',
      tags: [],
      authorId: options.authorId ?? 'unbekannt',
      createdAt: now,
      updatedAt: now,
    },
    setup: {
      output: 'paper',
      size: options.size ?? { ...PAGE_SIZES.A4 },
      orientation: options.orientation ?? 'portrait',
      margins: { top: 15, right: 15, bottom: 15, left: 15 },
      duplex: false,
      lineWeight: 1,
      solutionColor: 'solution',
      placeValueColors: null,
      locale: 'de-DE',
      handDrawn: false,
      taskStyle: 'friendly',
      grid: { step: 5, visible: false },
    },
    styles: {
      defaultFont: { ...DEFAULT_FONT },
      defaultFontSize: 16,
      textColor: '#1a1a1a',
    },
    frames: { [frame.id]: frame },
    assets: {},
    pages: [emptyPage(frame.id)],
    groups: {},
    seed: options.seed ?? Math.floor(Math.random() * 1_000_000),
    language: { syllableOverrides: {} },
  };
}
