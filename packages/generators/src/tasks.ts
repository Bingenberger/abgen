import type { Cell, TaskItem, TaskKind, WorksheetDocument } from '@abgen/model';
import type { Capacity, Warning } from './contract.js';
import { registerGenerator, requireGenerator } from './registry.js';
import { seedFor } from './rng.js';
import { ImpossibleConfiguration } from './blocks.js';
import { operationsGenerator, ROW_HEIGHT_MM } from './generators/operations.js';
import { numberWallGenerator } from './generators/numberWall.js';
import { numberHouseGenerator } from './generators/numberHouse.js';
import {
  arithmeticTableGenerator,
  arrowChainGenerator,
  numberChainGenerator,
  numberTriangleGenerator,
} from './generators/structures.js';
import {
  clockGenerator,
  hundredChartGenerator,
  hundredFrameGenerator,
  numberLineGenerator,
  tenFrameGenerator,
  twentyFrameGenerator,
} from './generators/representations.js';
import {
  baseTenBlocksGenerator,
  crosswordGenerator,
  matchingGenerator,
  moneyGenerator,
  multipleChoiceGenerator,
  phonicsTableGenerator,
  placeValueTableGenerator,
  syllablePuzzleGenerator,
  trueFalseGenerator,
} from './generators/formats.js';
import {
  calcWheelGenerator,
  geoboardGenerator,
  magicSquareGenerator,
  multiplicationGridGenerator,
  operatorWheelGenerator,
} from './generators/advanced.js';
import {
  comparisonGenerator,
  decompositionGenerator,
  partialWrittenMethodGenerator,
  writtenMethodGenerator,
} from './generators/methods.js';
import { wordProblemGenerator } from './wordProblems/generator.js';
import { calcLineGenerator } from './generators/calcLine.js';
import { abacusGenerator } from './generators/abacus.js';
import { discoveryPacketGenerator } from './generators/discoveryPacket.js';
import { gridPatternGenerator } from './generators/gridPattern.js';
import { readColorGenerator } from './generators/readColor.js';
import { sentencePuzzleGenerator, syllableCarpetGenerator } from './generators/language.js';
import { abcOrderGenerator, gapWordsGenerator } from './generators/wordExercises.js';
import { pictureWriteGenerator, wordPictureMatchGenerator } from './generators/pictureExercises.js';

export * from './generators/operations.js';
export * from './generators/numberWall.js';
export * from './generators/numberHouse.js';
export * from './generators/structures.js';
export * from './generators/representations.js';
export * from './generators/methods.js';
export * from './generators/advanced.js';
export * from './generators/formats.js';
export * from './generators/calcLine.js';
export * from './generators/abacus.js';
export * from './generators/discoveryPacket.js';
export * from './generators/gridPattern.js';
export * from './generators/readColor.js';
export * from './generators/language.js';
export * from './generators/wordExercises.js';
export * from './generators/pictureExercises.js';
export * from './wordProblems/generator.js';
export * from './wordProblems/templates.js';
export * from './wordProblems/expression.js';
export * from './wordProblems/format.js';

/** Alle Generatoren dieser Phase registrieren (Phase 3.3). */
export function registerBuiltInGenerators(): void {
  const all = [
    operationsGenerator,
    numberWallGenerator,
    numberHouseGenerator,
    // Phase 6.1
    numberTriangleGenerator,
    arrowChainGenerator,
    numberChainGenerator,
    arithmeticTableGenerator,
    tenFrameGenerator,
    twentyFrameGenerator,
    hundredFrameGenerator,
    hundredChartGenerator,
    numberLineGenerator,
    clockGenerator,
    writtenMethodGenerator,
    partialWrittenMethodGenerator,
    decompositionGenerator,
    comparisonGenerator,
    // Phase 8.1
    magicSquareGenerator,
    operatorWheelGenerator,
    calcWheelGenerator,
    multiplicationGridGenerator,
    geoboardGenerator,
    // Phase 8.2
    placeValueTableGenerator,
    moneyGenerator,
    baseTenBlocksGenerator,
    trueFalseGenerator,
    multipleChoiceGenerator,
    matchingGenerator,
    crosswordGenerator,
    syllablePuzzleGenerator,
    phonicsTableGenerator,
    wordProblemGenerator,
    // Dezember 2026
    calcLineGenerator,
    abacusGenerator,
    discoveryPacketGenerator,
    gridPatternGenerator,
    readColorGenerator,
    syllableCarpetGenerator,
    sentencePuzzleGenerator,
    gapWordsGenerator,
    abcOrderGenerator,
    pictureWriteGenerator,
    wordPictureMatchGenerator,
  ];
  for (const generator of all) {
    try {
      registerGenerator(generator);
    } catch {
      // Schon registriert – beim erneuten Laden eines Moduls unkritisch.
    }
  }
}

registerBuiltInGenerators();

/** Aufgabenarten, für die es in dieser Phase einen Generator gibt. */
export const AVAILABLE_KINDS: TaskKind[] = [
  'operations',
  'numberWall',
  'numberHouse',
  'numberTriangle',
  'arrowChain',
  'numberChain',
  'arithmeticTable',
  'tenFrame',
  'twentyFrame',
  'hundredFrame',
  'hundredChart',
  'numberLine',
  'calcLine',
  'clock',
  'writtenMethod',
  'partialWrittenMethod',
  'decomposition',
  'comparison',
  'magicSquare',
  'operatorWheel',
  'calcWheel',
  'multiplicationGrid',
  'geoboard',
  'placeValueTable',
  'money',
  'baseTenBlocks',
  'trueFalse',
  'multipleChoice',
  'matching',
  'crossword',
  'syllablePuzzle',
  'phonicsTable',
  'wordProblem',
  'abacus',
  'discoveryPacket',
  'gridPattern',
  'readColor',
  'syllableCarpet',
  'sentencePuzzle',
  'gapWords',
  'abcOrder',
  'pictureWrite',
  'wordPictureMatch',
];

export function hasGenerator(kind: TaskKind): boolean {
  return AVAILABLE_KINDS.includes(kind);
}

export interface GenerateOptions {
  /** 0 = gespeichertes Blatt, n = Variante n (Anhang A.6). */
  variantIndex?: number;
  /** Platz im Feld; ohne Angabe aus der Feldgröße. */
  capacity?: Capacity;
}

export interface GenerateResult {
  cells: Cell[];
  /** Hinweise aus `validate` sowie Abbrüche bei widersprüchlichen Angaben. */
  warnings: Warning[];
}

/**
 * Zellen eines Aufgabenfeldes erzeugen. Der Seed folgt Anhang A.6:
 * `hash(document.seed, item.id, generator.reseed, variantIndex)` – gleiches
 * Dokument ergibt also immer dasselbe Blatt.
 */
export function generateTask(
  document: WorksheetDocument,
  item: TaskItem,
  options: GenerateOptions = {},
): GenerateResult {
  const generator = requireGenerator(item.kind);
  const rng = seedFor({
    documentSeed: document.seed,
    itemId: item.id,
    reseed: item.generator.reseed,
    variantIndex: options.variantIndex ?? 0,
  });
  // „Größe“ vergrößert den Inhalt: Platz ist Rahmen ÷ Größe, sonst werden Zeilen abgeschnitten.
  const scale = item.contentScale ?? 1;
  const capacity: Capacity = options.capacity ?? {
    width: item.width / scale,
    height: item.height / scale,
    ...(item.display.maxTasks !== undefined && typeof item.display.maxTasks === 'number'
      ? { maxTasks: item.display.maxTasks }
      : {}),
  };

  const warnings = generator.validate(item.config);
  if (warnings.some((warning) => warning.severity === 'error')) {
    return { cells: [], warnings };
  }

  try {
    return { cells: generator.generate(item.config, rng, capacity), warnings };
  } catch (error) {
    if (error instanceof ImpossibleConfiguration) {
      return {
        cells: [],
        warnings: [...warnings, { path: error.path, message: error.message, severity: 'error' }],
      };
    }
    throw error;
  }
}

/** Zeilenhöhe der Rechenpäckchen – auch für die Darstellung. */
export { ROW_HEIGHT_MM };

export * from './generators/wordSearch.js';
export * from './generators/letterCloud.js';
