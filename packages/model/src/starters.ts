import { newId } from './common.js';
import { createDocument, defaultFrame, type NewDocumentOptions } from './factory.js';
import type { Item, TableCell } from './items.js';
import { emptyRichText } from './text.js';
import type { WorksheetDocument } from './document.js';

/**
 * Mitgelieferte Startvorlagen (Phase 4.3). Sie liegen im Code und nicht in der
 * Datenbank: So sind sie in jeder Instanz vorhanden und wachsen mit den
 * Aktualisierungen mit. Eigene Vorlagen entstehen daneben im Speicher.
 */
export interface StarterTemplate {
  /** Feste Kennung, damit Favoriten und Standardvorlage sie wiederfinden. */
  id: string;
  title: string;
  category: string;
  description: string;
  build(options?: NewDocumentOptions): WorksheetDocument;
}

function base(x: number, y: number, width: number, height: number) {
  return { id: newId(), x, y, width, height, rotation: 0, locked: false };
}

function text(
  x: number,
  y: number,
  width: number,
  height: number,
  content: string,
  fontSize?: number,
): Item {
  return {
    ...base(x, y, width, height),
    type: 'text',
    content: emptyRichText(content),
    effects: [],
    padding: 1,
    ...(fontSize ? { fontSize } : {}),
  };
}

function cell(content = ''): TableCell {
  const border = { kind: 'line' as const, weight: 0.3 };
  return {
    content: emptyRichText(content),
    borders: { top: border, right: border, bottom: border, left: border },
  };
}

function table(
  x: number,
  y: number,
  cols: number[],
  rows: number[],
  contents: string[][] = [],
): Item {
  const width = cols.reduce((sum, value) => sum + value, 0);
  const height = rows.reduce((sum, value) => sum + value, 0);
  return {
    ...base(x, y, width, height),
    type: 'table',
    cols,
    rows,
    cells: rows.map((_, row) => cols.map((__, col) => cell(contents[row]?.[col] ?? ''))),
    padding: 1.5,
  };
}

function lined(x: number, y: number, width: number, height: number, grade: 1 | 2 | 3 | 4): Item {
  return {
    ...base(x, y, width, height),
    type: 'linedText',
    grade,
    lineHeightPercent: 100,
    ratio: '1:2:1',
    highlightMainRow: false,
    content: emptyRichText(''),
    effects: [],
  };
}

function card(x: number, y: number, width: number, height: number): Item {
  return {
    ...base(x, y, width, height),
    type: 'shape',
    kind: 'roundRect',
    stroke: { color: '#1a1a1a', weight: 0.4 },
    fill: { kind: 'none' },
    params: { radius: 3 },
  };
}

/** Setzt die Felder auf ein frisches Dokument. */
function sheet(options: NewDocumentOptions, items: Item[]): WorksheetDocument {
  const document = createDocument(options);
  const page = document.pages[0]!;
  return { ...document, pages: [{ ...page, items }] };
}

export const STARTER_TEMPLATES: StarterTemplate[] = [
  {
    id: 'leeres-a4',
    title: 'Leeres A4',
    category: 'Allgemein',
    description: 'Leeres Blatt mit Kopfzeile für Name und Datum.',
    build: (options = {}) => createDocument({ title: 'Neues Arbeitsblatt', ...options }),
  },
  {
    id: 'mathe-uebungsblatt',
    title: 'Mathe-Übungsblatt',
    category: 'Mathematik',
    description: 'Überschrift, Rechenpäckchen, Zahlenmauer und Zahlenhaus.',
    build: (options = {}) =>
      sheet({ title: 'Mathe-Übungsblatt', ...options }, [
        text(0, 0, 180, 10, 'Rechne und male die Lösungen aus.', 16),
        {
          ...base(0, 16, 60, 60),
          type: 'task',
          kind: 'operations',
          mode: 'generated',
          config: { range: { min: 0, max: 20 }, taskType: 'result', operations: ['add'] },
          generator: { version: 'operations@1.0.0', reseed: 0 },
          resolved: [],
          display: { cellWidth: 12, cellHeight: 8, placeholder: 'box' },
        },
        {
          ...base(70, 16, 60, 45),
          type: 'task',
          kind: 'numberWall',
          mode: 'generated',
          config: { range: { min: 0, max: 20 }, taskType: 'base', levels: 3, operation: 'add' },
          generator: { version: 'numberWall@1.0.0', reseed: 0 },
          resolved: [],
          display: { cellWidth: 12, cellHeight: 8, placeholder: 'box' },
        },
        {
          ...base(0, 85, 60, 50),
          type: 'task',
          kind: 'numberHouse',
          mode: 'generated',
          config: { range: { min: 6, max: 10 }, taskType: 'halves', floors: 4 },
          generator: { version: 'numberHouse@1.0.0', reseed: 0 },
          resolved: [],
          display: { cellWidth: 12, cellHeight: 8, placeholder: 'box' },
        },
      ]),
  },
  {
    id: 'lineaturblatt',
    title: 'Lineaturblatt',
    category: 'Deutsch',
    description: 'Schreiblineatur Klasse 1 über das ganze Blatt.',
    build: (options = {}) =>
      sheet({ title: 'Lineaturblatt', ...options }, [
        text(0, 0, 180, 10, 'Schreibe die Wörter ab.', 16),
        lined(0, 14, 180, 60, 1),
        lined(0, 80, 180, 60, 1),
        lined(0, 146, 180, 60, 1),
      ]),
  },
  {
    id: 'wochenplan',
    title: 'Wochenplan',
    category: 'Organisation',
    description: 'Querformat mit Tagen, Fächern und Erledigt-Spalte.',
    build: (options = {}) =>
      sheet({ title: 'Wochenplan', orientation: 'landscape', ...options }, [
        text(0, 0, 150, 10, 'Mein Wochenplan', 18),
        table(
          0,
          14,
          [40, 42, 42, 42, 42, 42],
          [10, 22, 22, 22, 22, 22],
          [
            ['Aufgabe', 'Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag'],
            ['Deutsch'],
            ['Mathematik'],
            ['Sachunterricht'],
            ['Lesen'],
            ['Geschafft!'],
          ],
        ),
      ]),
  },
  {
    id: 'memory-karten',
    title: 'Memory-Karten',
    category: 'Spiele',
    description: 'Zwölf leere Karten zum Beschriften und Ausschneiden.',
    build: (options = {}) =>
      sheet({ title: 'Memory-Karten', ...options }, [
        text(0, 0, 180, 8, 'Schneide die Karten aus.', 14),
        ...Array.from({ length: 12 }, (_, index) =>
          card((index % 3) * 60, 12 + Math.floor(index / 3) * 55, 55, 50),
        ),
      ]),
  },
  {
    id: 'bingo',
    title: 'Bingo',
    category: 'Spiele',
    description: 'Bingo-Feld mit 5 × 5 Kästchen.',
    build: (options = {}) =>
      sheet({ title: 'Bingo', ...options }, [
        text(0, 0, 180, 12, 'B I N G O', 24),
        table(15, 16, [30, 30, 30, 30, 30], [30, 30, 30, 30, 30]),
      ]),
  },
];

export function starterTemplate(id: string): StarterTemplate | undefined {
  return STARTER_TEMPLATES.find((template) => template.id === id);
}

/** Vorlagen bekommen beim Anlegen einen neuen Seed und frische Kennungen. */
export function documentFromStarter(
  id: string,
  options: NewDocumentOptions = {},
): WorksheetDocument | null {
  const template = starterTemplate(id);
  return template ? template.build(options) : null;
}

export { defaultFrame };
