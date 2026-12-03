import {
  emptyRichText,
  LINEATURE_STYLE,
  newId,
  type Grade,
  type Item,
  type ShapeItem,
  type TableCell,
  type TaskConfig,
  type TaskKind,
} from '@abgen/model';
import type { Rect } from '@abgen/render';

/** Feldtypen, die die Werkzeugleiste anbietet (Phase 2 und 3). */
export type ToolType =
  | 'text'
  | 'bubble'
  | 'linedText'
  | 'table'
  | 'numbering'
  | 'image'
  | 'shape'
  | 'grid'
  | 'task'
  | 'wordSearch'
  | 'letterCloud'
  | 'solutionText'
  | 'solutionImage'
  | 'selfCheck'
  | 'qr'
  | 'chart'
  | 'formula'
  | 'pictogram';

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
  task: { size: { width: 60, height: 45 } },
  wordSearch: { size: { width: 90, height: 100 } },
  letterCloud: { size: { width: 80, height: 50 } },
  solutionText: { size: { width: 40, height: 10 } },
  solutionImage: { size: { width: 80, height: 40 } },
  selfCheck: { size: { width: 120, height: 25 } },
  qr: { size: { width: 25, height: 25 } },
  chart: { size: { width: 90, height: 60 } },
  formula: { size: { width: 50, height: 15 } },
  pictogram: { size: { width: 16, height: 20 } },
};

/** Aufgabenarten mit Generator (Phasen 3 und 6, Anhang C). */
export const TASK_KINDS: { kind: TaskKind; label: string }[] = [
  { kind: 'operations', label: 'Rechenpäckchen' },
  { kind: 'numberWall', label: 'Zahlenmauer' },
  { kind: 'numberHouse', label: 'Zahlenhaus' },
  { kind: 'numberTriangle', label: 'Rechendreieck' },
  { kind: 'arrowChain', label: 'Pfeilbild' },
  { kind: 'numberChain', label: 'Zahlenkette' },
  { kind: 'arithmeticTable', label: 'Rechentabelle' },
  { kind: 'tenFrame', label: 'Zehnerfeld' },
  { kind: 'twentyFrame', label: 'Zwanzigerfeld' },
  { kind: 'hundredFrame', label: 'Hunderterfeld' },
  { kind: 'hundredChart', label: 'Hundertertafel' },
  { kind: 'numberLine', label: 'Zahlenstrahl' },
  { kind: 'calcLine', label: 'Rechenstrich' },
  { kind: 'abacus', label: 'Rechenrahmen' },
  { kind: 'discoveryPacket', label: 'Entdeckerpäckchen' },
  { kind: 'gridPattern', label: 'Kästchenmuster' },
  { kind: 'readColor', label: 'Lesemalblatt' },
  { kind: 'syllableCarpet', label: 'Silbenteppich' },
  { kind: 'sentencePuzzle', label: 'Satzpuzzle' },
  { kind: 'gapWords', label: 'Lückenwörter' },
  { kind: 'abcOrder', label: 'ABC-Ordnen' },
  { kind: 'pictureWrite', label: 'Wort zum Bild' },
  { kind: 'wordPictureMatch', label: 'Wort und Bild' },
  { kind: 'clock', label: 'Uhr' },
  { kind: 'writtenMethod', label: 'Schriftliches Rechnen' },
  { kind: 'partialWrittenMethod', label: 'Halbschriftliches Rechnen' },
  { kind: 'decomposition', label: 'Zerlegungsaufgabe' },
  { kind: 'comparison', label: 'Vergleichsaufgabe' },
  { kind: 'magicSquare', label: 'Magisches Quadrat' },
  { kind: 'operatorWheel', label: 'Operatorfeld' },
  { kind: 'calcWheel', label: 'Rechenrad' },
  { kind: 'multiplicationGrid', label: 'Mal-Tabelle mit Summen' },
  { kind: 'geoboard', label: 'Geobrett' },
  { kind: 'placeValueTable', label: 'Stellenwerttafel' },
  { kind: 'money', label: 'Rechengeld' },
  { kind: 'baseTenBlocks', label: 'Mehrsystemblöcke' },
  { kind: 'trueFalse', label: 'Richtig/Falsch' },
  { kind: 'multipleChoice', label: 'Ankreuzen' },
  { kind: 'matching', label: 'Zuordnen' },
  { kind: 'crossword', label: 'Kreuzworträtsel' },
  { kind: 'syllablePuzzle', label: 'Silbenrätsel' },
  { kind: 'phonicsTable', label: 'Anlauttabelle' },
  { kind: 'wordProblem', label: 'Textaufgabe' },
];

/** Vorgaben je Aufgabenart. */
export function defaultTaskConfig(kind: TaskKind): TaskConfig {
  switch (kind) {
    case 'wordProblem':
      return {
        range: { min: 0, max: 100 },
        taskType: 'text',
        template: 'random',
        themes: ['sach', 'raetsel', 'zeit', 'geld'],
        steps: 'any',
        decimals: 0,
      };
    case 'numberWall':
      return { range: { min: 0, max: 20 }, taskType: 'base', levels: 3, operation: 'add' };
    case 'numberHouse':
      return { range: { min: 6, max: 10 }, taskType: 'halves', floors: 3 };
    case 'numberTriangle':
      return { range: { min: 1, max: 20 }, taskType: 'corners', operation: 'add' };
    case 'arrowChain':
      return {
        range: { min: 0, max: 100 },
        taskType: 'result',
        boxes: 4,
        operations: ['add', 'sub'],
      };
    case 'numberChain':
      return { range: { min: 0, max: 100 }, taskType: 'forward', length: 5, operation: 'add' };
    case 'arithmeticTable':
      return { range: { min: 0, max: 100 }, taskType: 'cells', operation: 'add', rows: 3, cols: 3 };
    case 'tenFrame':
      return { range: { min: 1, max: 10 }, taskType: 'dots', operation: 'add' };
    case 'twentyFrame':
      return { range: { min: 1, max: 20 }, taskType: 'dots', operation: 'add' };
    case 'hundredFrame':
      return { range: { min: 1, max: 100 }, taskType: 'dots', operation: 'add' };
    case 'hundredChart':
      return {
        range: { min: 1, max: 100 },
        taskType: 'fill',
        rows: 10,
        cols: 10,
        visible: 'random',
        visibleCount: 20,
        start: 1,
      };
    case 'numberLine':
      return { range: { min: 0, max: 20 }, taskType: 'labels', step: 1, labelEvery: 5, jumps: 0 };
    case 'calcLine':
      // `strategy` immer setzen: ohne sie liest das Schema die Konfiguration als Rechenpäckchen.
      return {
        range: { min: 0, max: 100 },
        taskType: 'fill',
        operations: ['add'],
        strategy: 'stepwise',
        arcs: 'given',
        second: 'tensUnits',
        crossing: { tens: 'with' },
      };
    case 'abacus':
      return { range: { min: 1, max: 20 }, taskType: 'read', size: 20 };
    case 'readColor':
      return { range: { min: 0, max: 0 }, taskType: 'color', sentences: 4, distractors: 2 };
    case 'syllableCarpet':
      return {
        range: { min: 0, max: 0 },
        taskType: 'read',
        consonants: 'M L',
        vowels: 'basic',
        layout: 'ordered',
        capital: true,
      };
    case 'sentencePuzzle':
      return { range: { min: 0, max: 0 }, taskType: 'order', texts: [] };
    case 'gapWords':
      return { range: { min: 0, max: 0 }, taskType: 'fill', words: [], gaps: 'vowels' };
    case 'abcOrder':
      return { range: { min: 0, max: 0 }, taskType: 'order', words: [] };
    case 'pictureWrite':
      return { range: { min: 0, max: 0 }, taskType: 'write', words: [], pictures: {}, lines: true };
    case 'wordPictureMatch':
      return { range: { min: 0, max: 0 }, taskType: 'match', words: [], pictures: {} };
    case 'gridPattern':
      return {
        range: { min: 0, max: 0 },
        taskType: 'mirror',
        axis: 'vertical',
        difficulty: 'medium',
      };
    case 'discoveryPacket':
      return {
        range: { min: 0, max: 20 },
        taskType: 'fill',
        operation: 'add',
        breakPattern: false,
        writingLines: 2,
      };
    case 'clock':
      return {
        range: { min: 0, max: 12 },
        taskType: 'read',
        given: 'hands',
        restrict: 'quarter',
        twoTimes: false,
      };
    case 'writtenMethod':
      return {
        range: { min: 100, max: 999 },
        taskType: 'standard',
        operation: 'add',
        operands: 2,
        carry: true,
      };
    case 'partialWrittenMethod':
      return { range: { min: 11, max: 100 }, taskType: 'steps', operation: 'add', showSigns: true };
    case 'decomposition':
      return {
        range: { min: 1, max: 100 },
        taskType: 'steps',
        crossing: 10,
        count: 4,
        operation: 'add',
      };
    case 'comparison':
      return { range: { min: 0, max: 100 }, taskType: 'sign', count: 6, allowEqual: false };
    case 'magicSquare':
      return { range: { min: 1, max: 100 }, taskType: 'fill', size: 3, givenCount: 5 };
    case 'operatorWheel':
      return {
        range: { min: 0, max: 100 },
        taskType: 'out',
        operation: 'add',
        spokes: 6,
        withCenter: true,
      };
    case 'calcWheel':
      return {
        range: { min: 1, max: 100 },
        taskType: 'rings',
        rings: 2,
        segments: 6,
        operation: 'add',
        gaps: 'ring',
      };
    case 'multiplicationGrid':
      return { range: { min: 1, max: 100 }, taskType: 'grid', rows: 3, cols: 3, level: 'medium' };
    case 'geoboard':
      return { range: { min: 0, max: 25 }, taskType: 'area', pins: 5 };
    case 'placeValueTable':
      return { range: { min: 100, max: 999 }, taskType: 'split', places: 3, count: 4 };
    case 'money':
      return {
        range: { min: 0, max: 20 },
        taskType: 'pay',
        maxCents: 2000,
        pieces: 'both',
        count: 4,
      };
    case 'baseTenBlocks':
      return { range: { min: 10, max: 999 }, taskType: 'count', count: 3 };
    case 'trueFalse':
      return { range: { min: 1, max: 20 }, taskType: 'check', count: 5 };
    case 'multipleChoice':
      return { range: { min: 1, max: 20 }, taskType: 'choice', count: 4 };
    case 'matching':
      return { range: { min: 1, max: 20 }, taskType: 'match', count: 5 };
    case 'crossword':
      return {
        range: { min: 0, max: 10 },
        taskType: 'fill',
        size: 11,
        entries: [
          { word: 'Hund', clue: 'Er bellt.' },
          { word: 'Nase', clue: 'Damit riecht man.' },
          { word: 'Haus', clue: 'Darin wohnt man.' },
        ],
      };
    case 'syllablePuzzle':
      return {
        range: { min: 0, max: 10 },
        taskType: 'build',
        words: ['Ta=sche', 'Blu=me', 'Som=mer'],
      };
    case 'phonicsTable':
      return { range: { min: 0, max: 10 }, taskType: 'table', cols: 6 };
    default:
      return { range: { min: 0, max: 20 }, taskType: 'result', operations: ['add'] };
  }
}

/** Standardgröße je Aufgabenart, damit das Feld gleich passt. */
export function defaultTaskSize(kind: TaskKind): { width: number; height: number } {
  switch (kind) {
    case 'wordProblem':
      return { width: 170, height: 80 };
    case 'hundredChart':
      return { width: 100, height: 90 };
    case 'hundredFrame':
      return { width: 80, height: 90 };
    case 'numberLine':
      return { width: 170, height: 30 };
    case 'calcLine':
      return { width: 170, height: 66 };
    case 'abacus':
      return { width: 140, height: 56 };
    case 'discoveryPacket':
      return { width: 170, height: 66 };
    case 'gridPattern':
      return { width: 170, height: 80 };
    case 'readColor':
      return { width: 170, height: 100 };
    case 'syllableCarpet':
      return { width: 170, height: 48 };
    case 'sentencePuzzle':
      return { width: 170, height: 66 };
    case 'gapWords':
      return { width: 170, height: 56 };
    case 'abcOrder':
      return { width: 170, height: 50 };
    case 'pictureWrite':
      return { width: 160, height: 80 };
    case 'wordPictureMatch':
      return { width: 140, height: 96 };
    case 'clock':
      return { width: 45, height: 55 };
    case 'numberTriangle':
      return { width: 55, height: 55 };
    case 'arrowChain':
    case 'numberChain':
      return { width: 150, height: 20 };
    case 'arithmeticTable':
      return { width: 70, height: 50 };
    case 'writtenMethod':
      return { width: 50, height: 40 };
    case 'partialWrittenMethod':
      return { width: 80, height: 30 };
    case 'decomposition':
      return { width: 120, height: 45 };
    case 'comparison':
      return { width: 60, height: 60 };
    case 'tenFrame':
      return { width: 60, height: 35 };
    case 'magicSquare':
      return { width: 55, height: 60 };
    case 'operatorWheel':
    case 'calcWheel':
    case 'geoboard':
      return { width: 70, height: 70 };
    case 'multiplicationGrid':
      return { width: 80, height: 60 };
    case 'placeValueTable':
      return { width: 90, height: 45 };
    case 'money':
      return { width: 150, height: 40 };
    case 'baseTenBlocks':
      return { width: 150, height: 60 };
    case 'trueFalse':
    case 'multipleChoice':
      return { width: 170, height: 70 };
    case 'matching':
      return { width: 120, height: 60 };
    case 'crossword':
      return { width: 120, height: 150 };
    case 'syllablePuzzle':
      return { width: 150, height: 50 };
    case 'phonicsTable':
      return { width: 170, height: 190 };
    case 'twentyFrame':
      return { width: 90, height: 35 };
    default:
      return { ...TOOL_DEFAULTS.task.size };
  }
}

export interface CreateItemOptions {
  /** Aufgabenart für das Aufgabenwerkzeug. */
  taskKind?: TaskKind;
  /** Form für das Formwerkzeug. */
  shapeKind?: ShapeItem['kind'];
  /** Klassenstufe der Lineatur. */
  grade?: Grade;
  /** Asset für ein Bildfeld. */
  assetId?: string;
  /** Darstellung des Karofelds. */
  display?: Extract<Item, { type: 'grid' }>['display'];
  /** Einstellungen der Aufgabe, die die Vorgaben überschreiben (Wortlisten-Werkstatt). */
  taskConfig?: Record<string, unknown>;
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
      return {
        ...base,
        type: 'text',
        content: emptyRichText(''),
        effects: [],
        padding: 1,
        autoHeight: true,
      };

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
        ratio: '1:1:1',
        highlightMainRow: false,
        rowGap: LINEATURE_STYLE[options.grade ?? 1].gap,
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

    case 'task': {
      const kind = options.taskKind ?? 'operations';
      const size = defaultTaskSize(kind);
      return {
        ...base,
        // Nur anpassen, wenn das Feld mit der Standardgröße eingefügt wurde.
        ...(Math.abs(base.width - TOOL_DEFAULTS.task.size.width) < 0.5 &&
        Math.abs(base.height - TOOL_DEFAULTS.task.size.height) < 0.5
          ? { width: size.width, height: size.height }
          : {}),
        type: 'task',
        kind,
        mode: 'generated',
        config: { ...defaultTaskConfig(kind), ...options.taskConfig },
        generator: { version: `${kind}@1.0.0`, reseed: 0 },
        resolved: [],
        display: { cellWidth: 12, cellHeight: 8, placeholder: 'box' },
      };
    }

    case 'qr':
      return { ...base, type: 'qr', content: 'https://example.org' };

    case 'chart':
      return {
        ...base,
        type: 'chart',
        kind: 'column',
        points: [
          { value: 3, label: 'Hund' },
          { value: 5, label: 'Katze' },
          { value: 2, label: 'Maus' },
        ],
        axes: { showX: true, showY: true },
        legend: false,
      };

    case 'formula':
      return { ...base, type: 'formula', source: '1/2 + 1/4', fontSize: 16 };

    case 'pictogram':
      return { ...base, type: 'pictogram', symbol: 'cut', label: 'Ausschneiden' };

    case 'solutionText':
      return {
        ...base,
        type: 'solutionText',
        answer: '',
        distractors: [],
        frame: 'underline',
        equalWidthOnPage: true,
      };

    case 'solutionImage':
      return {
        ...base,
        type: 'solutionImage',
        correctAssetId: options.assetId ?? '',
        distractorAssetIds: [],
      };

    case 'selfCheck':
      return {
        ...base,
        type: 'selfCheck',
        linkedItemIds: [],
        motif: 'rect',
        distractorCount: 3,
        reseed: 0,
      };

    case 'wordSearch':
      return {
        ...base,
        type: 'wordSearch',
        cols: 10,
        rows: 10,
        difficulty: 'easy',
        words: ['Hund', 'Katze', 'Maus', 'Pferd'],
        umlauts: 'keep',
        case: 'upper',
        appendWords: true,
        highlightFirst: false,
        reseed: 0,
      };

    case 'letterCloud':
      return {
        ...base,
        type: 'letterCloud',
        text: 'Ameise',
        // Neue Schüttelwörter erscheinen gleich als Wolke.
        motif: 'cloud',
        highlightFirst: true,
        colorVariant: 'none',
        reseed: 0,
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
