import { z } from 'zod';
import { colorSchema, gradeSchema, idSchema, mmSchema } from './common.js';
import { fontRefSchema } from './fonts.js';
import { richTextSchema, textEffectSchema } from './text.js';
import {
  cellSchema,
  generatorRefSchema,
  taskConfigSchema,
  taskDisplaySchema,
  taskKindSchema,
} from './task.js';

// ---------------------------------------------------------------------------
// Gemeinsame Basis (A.4)
// ---------------------------------------------------------------------------

export const boardInteractionSchema = z.object({
  movable: z.boolean(),
  visibleAtStart: z.boolean(),
  toggleOnTap: z.boolean(),
  variants: z.object({ show: z.boolean(), count: z.number().int().min(1) }).optional(),
});
export type BoardInteraction = z.infer<typeof boardInteractionSchema>;

/** Lerngruppen ★ / ★★ / ★★★: je Lerngruppe ein eigenes Blatt beim Drucken. */
export const LEVELS = ['basic', 'standard', 'advanced'] as const;
export const levelSchema = z.enum(LEVELS);
export type Level = z.infer<typeof levelSchema>;

const itemBaseShape = {
  id: idSchema,
  x: mmSchema,
  y: mmSchema,
  width: mmSchema,
  height: mmSchema,
  /** Drehung in Grad, im Uhrzeigersinn um die Feldmitte. */
  rotation: z.number(),
  locked: z.boolean(),
  groupId: idSchema.optional(),
  anchors: z.array(z.object({ guideId: idSchema })).optional(),
  hidden: z
    .object({
      paper: z.boolean().optional(),
      board: z.boolean().optional(),
    })
    .optional(),
  board: boardInteractionSchema.optional(),
  /** Lerngruppen, auf deren Blättern das Feld erscheint; fehlt/leer = auf allen. */
  levels: z.array(levelSchema).max(3).optional(),
  /**
   * Größe des Inhalts (1 = 100 %), nur bei Übungsfeldern: Ziehen an der Ecke
   * vergrößert Kästchen, Abstände und Schrift gleichmäßig.
   */
  contentScale: z.number().min(0.25).max(4).optional(),
};

export const itemBaseSchema = z.object(itemBaseShape);
export type ItemBase = z.infer<typeof itemBaseSchema>;

export const borderSchema = z.object({
  kind: z.enum(['none', 'line', 'box', 'roundBox', 'dashed']),
  weight: z.number().positive().optional(),
  color: colorSchema.optional(),
  radius: mmSchema.optional(),
});
export type Border = z.infer<typeof borderSchema>;

export const strokeSchema = z.object({
  color: colorSchema,
  weight: z.number().positive(),
  dash: z.enum(['solid', 'dashed', 'dotted']).optional(),
  startCap: z.enum(['none', 'arrow', 'dot']).optional(),
  endCap: z.enum(['none', 'arrow', 'dot']).optional(),
});
export type Stroke = z.infer<typeof strokeSchema>;

export const fillSchema = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('none') }),
  z.object({ kind: z.literal('solid'), color: colorSchema }),
  z.object({
    kind: z.literal('pattern'),
    pattern: z.enum(['hatch', 'cross', 'dots']),
    color: colorSchema,
  }),
  z.object({ kind: z.literal('grid'), step: mmSchema, color: colorSchema }),
]);
export type Fill = z.infer<typeof fillSchema>;

// ---------------------------------------------------------------------------
// Text und Textumfeld (A.4-Tabelle)
// ---------------------------------------------------------------------------

const textShape = {
  content: richTextSchema,
  effects: z.array(textEffectSchema).default([]),
  border: borderSchema.optional(),
  lineNumbers: z.boolean().optional(),
  /** Textfluss in ein weiteres Textfeld. */
  flowTo: idSchema.optional(),
  font: fontRefSchema.optional(),
  fontSize: z.number().positive().optional(),
  align: z.enum(['left', 'center', 'right', 'justify']).optional(),
  valign: z.enum(['top', 'middle', 'bottom']).optional(),
  /** Zeilenabstand in Prozent der Schriftgröße (Phase 2.1). */
  lineHeightPercent: z.number().min(80).max(600).optional(),
  /** Innenabstand in mm. */
  padding: mmSchema.optional(),
  /** Höhe folgt dem Inhalt. */
  autoHeight: z.boolean().optional(),
};

export const textItemSchema = z.object({
  ...itemBaseShape,
  type: z.literal('text'),
  ...textShape,
  /**
   * Aus einer beschriebenen Lineatur umgewandelt (Migration 1→2): Der Editor
   * misst das Feld beim Öffnen genau auf die Schreiblinie ein und entfernt die Angabe.
   */
  pendingLineatureFit: z.literal(true).optional(),
});
export type TextItem = z.infer<typeof textItemSchema>;

export const bubbleItemSchema = z.object({
  ...itemBaseShape,
  type: z.literal('bubble'),
  ...textShape,
  shape: z.enum(['speech', 'thought']),
  /** Spitze der Sprechblase, relativ zur linken oberen Feldecke in mm. */
  tail: z.object({ x: mmSchema, y: mmSchema }),
  fillBackground: z.boolean(),
});
export type BubbleItem = z.infer<typeof bubbleItemSchema>;

export const linedTextItemSchema = z.object({
  ...itemBaseShape,
  type: z.literal('linedText'),
  grade: gradeSchema,
  /** Unter 100 % nur aus der Umwandlung von „nach Schriftgröße“ (Schemaversion 1). */
  lineHeightPercent: z.number().min(40).max(300),
  ratio: z.enum(['auto', '1:1:1', '1:2:1']),
  /** Füllfarbe der Hauptzeile. */
  rowFill: colorSchema.optional(),
  /** Füllfarbe des Zeilenzwischenraums. */
  gapFill: colorSchema.optional(),
  highlightMainRow: z.boolean(),
  writingHouse: z.enum(['left', 'right', 'both']).optional(),
  /** Schreiblernhaus bunt (Vorgabe) oder schwarz-weiß als Umrisszeichnung. */
  writingHouseStyle: z.enum(['color', 'mono']).optional(),
  /** Abstand zwischen den Zeilen in mm; ohne Angabe siehe rowGapOf. */
  rowGap: z.number().min(0).max(30).optional(),
  /** Gefülltes Rechteck hinter dem ganzen Block; die Zeilen rücken 3 mm ein. */
  backdrop: colorSchema.optional(),
  /** Schwungübung (Dezember 2026): Muster je Zeile, Anfang schwarz vorgegeben. */
  swing: z.enum(['garland', 'arcade', 'wave', 'zigzag', 'loop', 'castle']).optional(),
  /** Nachspuren (Rest grau gestrichelt, Vorgabe) oder Fortsetzen (nur der Anfang). */
  swingMode: z.enum(['trace', 'continue']).optional(),
  // Seit Schemaversion 2 trägt die Lineatur keinen Text; Text darauf ist ein Textfeld.
});
export type LinedTextItem = z.infer<typeof linedTextItemSchema>;

export const tableCellSchema = z.object({
  content: richTextSchema,
  fill: colorSchema.optional(),
  borders: z.object({
    top: borderSchema.optional(),
    right: borderSchema.optional(),
    bottom: borderSchema.optional(),
    left: borderSchema.optional(),
  }),
  span: z.object({ rows: z.number().int().min(1), cols: z.number().int().min(1) }).optional(),
});
export type TableCell = z.infer<typeof tableCellSchema>;

export const tableItemSchema = z.object({
  ...itemBaseShape,
  type: z.literal('table'),
  /** Zeilenhöhen in mm. */
  rows: z.array(mmSchema).min(1),
  /** Spaltenbreiten in mm. */
  cols: z.array(mmSchema).min(1),
  cells: z.array(z.array(tableCellSchema)),
  padding: mmSchema,
  /** Rahmen des ganzen Felds (Phase 2.5). */
  border: borderSchema.optional(),
  font: fontRefSchema.optional(),
  fontSize: z.number().positive().optional(),
});
export type TableItem = z.infer<typeof tableItemSchema>;

export const numberingItemSchema = z.object({
  ...itemBaseShape,
  type: z.literal('numbering'),
  /** Fortlaufend aus der Seitenreihenfolge berechnen. */
  auto: z.boolean(),
  value: z.string().optional(),
  /** Darstellung der Zahl (Phase 2.6). */
  format: z.enum(['n.', 'n)', '(n)', 'n']).optional(),
  /** Startwert der automatischen Zählung. */
  start: z.number().int().optional(),
  font: fontRefSchema.optional(),
  fontSize: z.number().positive().optional(),
  /** Schriftfarbe, z. B. Weiß auf einer dunklen Marke; fehlt sie, gilt die Textfarbe. */
  color: colorSchema.optional(),
});
export type NumberingItem = z.infer<typeof numberingItemSchema>;

// ---------------------------------------------------------------------------
// Bild, Form, Raster
// ---------------------------------------------------------------------------

/** Effekte des Bildeditors, in der Reihenfolge, in der sie wirken. */
export const EFFECT_IDS = [
  'bright',
  'contrast',
  'vivid',
  'pale',
  'scan',
  'gray',
  'sepia',
  'warm',
  'cold',
  'invert',
] as const;
export type EffectId = (typeof EFFECT_IDS)[number];

const unit = z.number().min(0).max(1);
const editRectShape = { x: unit, y: unit, w: unit, h: unit };

/** Ein Schritt des Bildeditors; Lagen relativ (0–1) zum Bild an dieser Stelle. */
export const editStepSchema = z.discriminatedUnion('type', [
  z.object({ type: z.literal('rotate'), dir: z.union([z.literal(1), z.literal(-1)]) }),
  z.object({ type: z.literal('flip') }),
  z.object({ type: z.literal('crop'), ...editRectShape }),
  z.object({ type: z.literal('bar'), ...editRectShape }),
  z.object({
    type: z.literal('pixel'),
    r: z.number().positive().max(0.5),
    pts: z
      .array(z.tuple([z.number(), z.number()]))
      .min(1)
      .max(4000),
  }),
]);
export type EditStep = z.infer<typeof editStepSchema>;

/**
 * Bearbeitung eines Bildes: Das Feld zeigt das Ergebnis als eigenes Bild; Ausgangsbild
 * und Schritte erlauben, ohne Verlust erneut beim Original anzufangen.
 */
export const imageEditSchema = z.object({
  sourceAssetId: idSchema,
  steps: z.array(editStepSchema).max(200),
  effects: z.partialRecord(z.enum(EFFECT_IDS), z.number().min(0).max(100)),
});
export type ImageEdit = z.infer<typeof imageEditSchema>;

export const imageItemSchema = z.object({
  ...itemBaseShape,
  type: z.literal('image'),
  assetId: idSchema,
  /** Beschnitt in Anteilen der Bildkanten (0–1). */
  crop: z.object({
    top: z.number().min(0).max(1),
    right: z.number().min(0).max(1),
    bottom: z.number().min(0).max(1),
    left: z.number().min(0).max(1),
  }),
  flip: z.object({ horizontal: z.boolean(), vertical: z.boolean() }),
  recolor: colorSchema.optional(),
  whiteToTransparent: z.boolean(),
  opacity: z.number().min(0).max(1),
  style: z.enum(['color', 'bw', 'outline']),
  border: borderSchema.optional(),
  edit: imageEditSchema.optional(),
});
export type ImageItem = z.infer<typeof imageItemSchema>;

export const SHAPE_KINDS = [
  'line',
  'arrow',
  'arc',
  'rect',
  'roundRect',
  'diamond',
  'ellipse',
  'polygon',
  'star',
  'pyramid',
  'fractionCircle',
] as const;

export const shapeItemSchema = z.object({
  ...itemBaseShape,
  type: z.literal('shape'),
  kind: z.enum(SHAPE_KINDS),
  stroke: strokeSchema,
  fill: fillSchema,
  /** Formparameter, z. B. { points: 5 } für Stern, { segments, filled } für Bruchkreis. */
  params: z.record(z.string(), z.union([z.number(), z.string(), z.boolean()])).default({}),
});
export type ShapeItem = z.infer<typeof shapeItemSchema>;

export const gridCellSchema = z.object({
  row: z.number().int().nonnegative(),
  col: z.number().int().nonnegative(),
  state: z.enum(['empty', 'filled', 'crossed']),
  color: colorSchema.optional(),
  label: z.string().optional(),
});
export type GridCell = z.infer<typeof gridCellSchema>;

export const gridItemSchema = z.object({
  ...itemBaseShape,
  type: z.literal('grid'),
  cellWidth: mmSchema,
  cellHeight: mmSchema,
  display: z.enum(['squares', 'circles', 'octagons', 'dots', 'iso']),
  cells: z.array(gridCellSchema).default([]),
  stroke: strokeSchema.optional(),
  /** Spalten und Zeilen; ohne Angabe aus Feldgröße und Kästchengröße. */
  cols: z.number().int().min(1).optional(),
  rows: z.number().int().min(1).optional(),
  /** Außenrand stärker zeichnen (Phase 2.8). */
  thickBorder: z.boolean().optional(),
  /** Lösungsstrich unter der letzten Zeile. */
  solutionRule: z.enum(['none', 'single', 'double']).optional(),
  /** Füllfarbe der Kästchen. */
  cellColor: colorSchema.optional(),
  /** Schmale Kästchen für Komma und Klammern. */
  narrowColumns: z.array(z.number().int().nonnegative()).optional(),
  font: fontRefSchema.optional(),
  fontSize: z.number().positive().optional(),
});
export type GridItem = z.infer<typeof gridItemSchema>;

// ---------------------------------------------------------------------------
// Code, Medien, Diagramm, Formel
// ---------------------------------------------------------------------------

export const qrItemSchema = z.object({
  ...itemBaseShape,
  type: z.literal('qr'),
  content: z.string().min(1),
  border: borderSchema.optional(),
});
export type QrItem = z.infer<typeof qrItemSchema>;

export const chartItemSchema = z.object({
  ...itemBaseShape,
  type: z.literal('chart'),
  kind: z.enum(['bar', 'column', 'pie']),
  points: z.array(
    z.object({ value: z.number(), label: z.string(), color: colorSchema.optional() }),
  ),
  axes: z
    .object({
      showX: z.boolean(),
      showY: z.boolean(),
      step: z.number().positive().optional(),
      maxValue: z.number().optional(),
      xLabel: z.string().optional(),
      yLabel: z.string().optional(),
    })
    .optional(),
  legend: z.boolean().default(false),
  font: fontRefSchema.optional(),
  fontSize: z.number().positive().optional(),
});
export type ChartItem = z.infer<typeof chartItemSchema>;

export const formulaItemSchema = z.object({
  ...itemBaseShape,
  type: z.literal('formula'),
  /** AsciiMath-Quelltext. */
  source: z.string(),
  fontSize: z.number().positive(),
});
export type FormulaItem = z.infer<typeof formulaItemSchema>;

// ---------------------------------------------------------------------------
// Aufgabenfeld (A.6)
// ---------------------------------------------------------------------------

export const taskItemSchema = z.object({
  ...itemBaseShape,
  type: z.literal('task'),
  kind: taskKindSchema,
  mode: z.enum(['generated', 'manual']),
  config: taskConfigSchema,
  generator: generatorRefSchema,
  resolved: z.array(cellSchema).default([]),
  display: taskDisplaySchema.default({}),
  font: fontRefSchema.optional(),
  fontSize: z.number().positive().optional(),
});
export type TaskItem = z.infer<typeof taskItemSchema>;

// ---------------------------------------------------------------------------
// Lösungen und Selbstkontrolle (A.7)
// ---------------------------------------------------------------------------

export const solutionTextItemSchema = z.object({
  ...itemBaseShape,
  type: z.literal('solutionText'),
  answer: z.string(),
  accept: z.array(z.string()).optional(),
  caseSensitive: z.boolean().optional(),
  distractors: z.array(z.string()).default([]),
  frame: z.enum(['underline', 'box', 'none']),
  equalWidthOnPage: z.boolean(),
  font: fontRefSchema.optional(),
  fontSize: z.number().positive().optional(),
});
export type SolutionTextItem = z.infer<typeof solutionTextItemSchema>;

export const solutionImageItemSchema = z.object({
  ...itemBaseShape,
  type: z.literal('solutionImage'),
  /** Leer, solange noch kein Bild gewählt ist (Editor zeigt einen Hinweis). */
  correctAssetId: z.string(),
  distractorAssetIds: z.array(idSchema).default([]),
  /** Reihenfolge der Bilder neu mischen (optional, alte Blätter: 0). */
  reseed: z.number().int().nonnegative().optional(),
});
export type SolutionImageItem = z.infer<typeof solutionImageItemSchema>;

export const selfCheckItemSchema = z.object({
  ...itemBaseShape,
  type: z.literal('selfCheck'),
  linkedItemIds: z.array(idSchema).default([]),
  motif: z.enum(['snake', 'car', 'hedgehog', 'rect']),
  distractorCount: z.number().int().nonnegative(),
  reseed: z.number().int().nonnegative(),
});
export type SelfCheckItem = z.infer<typeof selfCheckItemSchema>;

// ---------------------------------------------------------------------------
// Sprachrätsel
// ---------------------------------------------------------------------------

export const wordSearchItemSchema = z.object({
  ...itemBaseShape,
  type: z.literal('wordSearch'),
  cols: z.number().int().min(2),
  rows: z.number().int().min(2),
  difficulty: z.enum(['easy', 'medium', 'hard']),
  words: z.array(z.string().min(1)),
  /** Umlaute als Ä/Ö/Ü oder als AE/OE/UE setzen. */
  umlauts: z.enum(['keep', 'expand']),
  case: z.enum(['upper', 'lower', 'keep']),
  /** Wortliste unter das Rätsel setzen. */
  appendWords: z.boolean(),
  highlightFirst: z.boolean(),
  reseed: z.number().int().nonnegative(),
  font: fontRefSchema.optional(),
  fontSize: z.number().positive().optional(),
});
export type WordSearchItem = z.infer<typeof wordSearchItemSchema>;

export const letterCloudItemSchema = z.object({
  ...itemBaseShape,
  type: z.literal('letterCloud'),
  text: z.string().min(1),
  motif: z.string().optional(),
  highlightFirst: z.boolean(),
  colorVariant: z.enum(['none', 'syllables', 'random']),
  reseed: z.number().int().nonnegative().default(0),
  font: fontRefSchema.optional(),
  fontSize: z.number().positive().optional(),
});
export type LetterCloudItem = z.infer<typeof letterCloudItemSchema>;

/**
 * Symbole der Piktogramme, nach Gruppen geordnet (Arbeitsformen, Tätigkeiten,
 * Material, Organisation). Die ersten zwölf Schlüssel von Phase 8.2 bleiben gültig.
 */
export const PICTOGRAM_SYMBOLS = [
  // Arbeitsformen
  'single',
  'partner',
  'group',
  'circleTime',
  'present',
  'quiet',
  // Tätigkeiten
  'read',
  'write',
  'paint',
  'cut',
  'glue',
  'listen',
  'speak',
  'think',
  'check',
  'tick',
  'underline',
  'encircle',
  'connect',
  'calculate',
  'lay',
  'point',
  'lookup',
  'computer',
  // Material
  'ruler',
  'eraser',
  'pencils',
  'notebook',
  'book',
  'dictionary',
  'abacus',
  'dice',
  'counters',
  'tablet',
  'headphones',
  // Organisation
  'time',
  'tip',
  'extra',
  'homework',
] as const;

/**
 * Piktogramm für Arbeitsaufträge (Phase 8.2): ein Symbol mit Beschriftung,
 * das zeigt, was zu tun ist – schneiden, kleben, malen, lesen …
 */
export const pictogramItemSchema = z.object({
  ...itemBaseShape,
  type: z.literal('pictogram'),
  symbol: z.enum(PICTOGRAM_SYMBOLS),
  label: z.string().optional(),
  /** Symbolfarbe; ohne Angabe die Textfarbe. */
  color: colorSchema.optional(),
  /** Kachelfarbe hinter dem Symbol; ohne Angabe keine Kachel. */
  background: colorSchema.optional(),
});
export type PictogramItem = z.infer<typeof pictogramItemSchema>;

// ---------------------------------------------------------------------------
// Union
// ---------------------------------------------------------------------------

export const itemSchema = z.discriminatedUnion('type', [
  textItemSchema,
  bubbleItemSchema,
  linedTextItemSchema,
  tableItemSchema,
  numberingItemSchema,
  imageItemSchema,
  shapeItemSchema,
  qrItemSchema,
  chartItemSchema,
  formulaItemSchema,
  gridItemSchema,
  taskItemSchema,
  solutionTextItemSchema,
  solutionImageItemSchema,
  selfCheckItemSchema,
  wordSearchItemSchema,
  letterCloudItemSchema,
  pictogramItemSchema,
]);
export type Item = z.infer<typeof itemSchema>;
export type ItemType = Item['type'];

/** Feldtypen, die gedreht werden dürfen (Phase 1.2). */
export const ROTATABLE_ITEM_TYPES: ItemType[] = [
  'text',
  'bubble',
  'image',
  'shape',
  'qr',
  'formula',
  'letterCloud',
];

export function isRotatable(item: Item): boolean {
  return ROTATABLE_ITEM_TYPES.includes(item.type);
}
