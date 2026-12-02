import { newId } from './common.js';
import { createDocument, defaultFrame, type NewDocumentOptions } from './factory.js';
import type { Item, TableCell } from './items.js';
import { LINEATURE_STYLE } from './lineature.js';
import type { TaskConfig, TaskKind } from './task.js';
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
  return { id: newId(), x, y: y + 12, width, height, rotation: 0, locked: false };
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
    ratio: '1:1:1',
    highlightMainRow: false,
    rowGap: LINEATURE_STYLE[grade].gap,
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

function task(
  x: number,
  y: number,
  width: number,
  height: number,
  kind: TaskKind,
  config: TaskConfig,
): Item {
  return {
    ...base(x, y, width, height),
    type: 'task',
    kind,
    mode: 'generated',
    config,
    generator: { version: `${kind}@1.0.0`, reseed: 0 },
    resolved: [],
    display: { cellWidth: 12, cellHeight: 8, placeholder: 'box' },
  };
}
function answer(x: number, y: number, solution: string, accept: string[] = []): Item {
  return {
    ...base(x, y, 100, 10),
    type: 'solutionText',
    answer: solution,
    accept,
    distractors: [],
    frame: 'underline',
    equalWidthOnPage: true,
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
    id: 'zehneruebergang-20',
    title: 'Über den Zehner bis 20',
    category: 'Mathematik',
    description: 'Zehnerübergang mit Beispiel, Zerlegungshilfe und Entdeckerfrage. Klasse 1/2.',
    build: (options = {}) =>
      sheet({ title: 'Über den Zehner bis 20', ...options }, [
        text(0, 0, 180, 12, 'Rechne über die 10.', 18),
        text(
          0,
          15,
          180,
          24,
          'Beispiel: 8 + 5 = 13. Zerlege 5 in 2 und 3. Erst 8 + 2 = 10, dann 10 + 3 = 13.',
          14,
        ),
        text(0, 43, 180, 10, 'Zerlege die zweite Zahl. Rechne dann aus.', 14),
        task(0, 57, 170, 90, 'decomposition', {
          range: { min: 1, max: 20 },
          taskType: 'steps',
          crossing: 10,
          count: 4,
          operation: 'add',
        }),
        text(
          0,
          155,
          180,
          20,
          'Entdecke: Erfinde zwei weitere Aufgaben mit dem Ergebnis 13. Erkläre deinen Rechenweg.',
          14,
        ),
        lined(0, 181, 180, 52, 2),
      ]),
  },
  {
    id: 'uhrzeiten-lesen',
    title: 'Uhrzeiten lesen',
    category: 'Mathematik',
    description: 'Ganze und halbe Stunden mit Einführung und passenden Antwortfeldern. Klasse 2.',
    build: (options = {}) =>
      sheet({ title: 'Uhrzeiten lesen', ...options }, [
        text(0, 0, 180, 12, 'Wie spät ist es?', 18),
        text(
          0,
          16,
          180,
          24,
          'Der kurze Zeiger zeigt die Stunde. Der lange Zeiger zeigt die Minuten. Schreibe zum Beispiel 3:00 oder 3:30.',
          14,
        ),
        task(0, 45, 165, 60, 'clock', {
          range: { min: 0, max: 12 },
          taskType: 'read',
          given: 'hands',
          restrict: 'full',
          twoTimes: true,
        }),
        task(0, 113, 165, 60, 'clock', {
          range: { min: 0, max: 12 },
          taskType: 'read',
          given: 'hands',
          restrict: 'half',
          twoTimes: true,
        }),
        text(
          0,
          182,
          180,
          22,
          'Erzähle: Um wie viel Uhr beginnt dein Schultag? Zeichne eine passende Uhr.',
          14,
        ),
        lined(0, 210, 180, 36, 2),
      ]),
  },
  {
    id: 'lesen-regen',
    title: 'Lesen und verstehen: Im Regen',
    category: 'Deutsch',
    description:
      'Kurzer Lesetext mit zwei überprüfbaren Fragen und einer offenen Erzählaufgabe. Klasse 1/2.',
    build: (options = {}) =>
      sheet({ title: 'Im Regen', ...options }, [
        text(0, 0, 180, 12, 'Lies die Geschichte.', 18),
        text(
          0,
          17,
          180,
          40,
          'Mia geht mit ihrem Hund in den Park. Es regnet. Mia hat einen roten Schirm. Der Hund springt in eine Pfütze. Mia lacht.',
          16,
        ),
        text(0, 65, 180, 12, 'Welche Farbe hat Mias Schirm?', 14),
        answer(0, 80, 'rot', ['Rot', 'einen roten Schirm', 'roten']),
        text(0, 103, 180, 12, 'Wohin geht Mia mit dem Hund?', 14),
        answer(0, 118, 'in den Park', ['Park', 'den Park']),
        text(
          0,
          143,
          180,
          25,
          'Erzähle oder schreibe: Was könnte als Nächstes passieren? Für diese Frage gibt es viele gute Ideen.',
          14,
        ),
        lined(0, 176, 180, 65, 2),
      ]),
  },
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
        text(0, 0, 180, 10, 'Rechne. Schreibe die fehlenden Zahlen auf.', 16),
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
    description: 'Wörter zum Abschreiben mit Schreiblineatur für Klasse 1.',
    build: (options = {}) =>
      sheet({ title: 'Lineaturblatt', ...options }, [
        text(0, 0, 180, 10, 'Schreibe ab: Mama · Oma · Lama', 16),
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
