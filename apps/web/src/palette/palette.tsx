import type { ReactElement } from 'react';
import {
  TextTIcon,
  ChatCircleIcon,
  TextAlignLeftIcon,
  GridFourIcon,
  TableIcon,
  ShapesIcon,
  ImageIcon,
  MathOperationsIcon,
  MagnifyingGlassIcon,
  ShuffleIcon,
  TextUnderlineIcon,
  CheckSquareIcon,
  ScissorsIcon,
  ChartBarIcon,
  FunctionIcon,
  QrCodeIcon,
  ListNumbersIcon,
  PencilSimpleLineIcon,
  PuzzlePieceIcon,
  PaintBrushIcon,
  ImagesIcon,
  FilesIcon,
  UploadSimpleIcon,
  DeviceMobileIcon,
  BooksIcon,
} from '@phosphor-icons/react';
import type { WorksheetDocument } from '@abgen/model';
import type { ImageSource } from '../api/assets.js';
import { TASK_KINDS, type CreateItemOptions, type ToolType } from '../state/factories.js';
import { GRID_DISPLAYS, SHAPE_KINDS } from '../components/choices/catalog.js';

/**
 * Federmäppchen: alle Felder und Bausteine, sortiert nach fünf Themen. Reine
 * Daten – die Oberfläche (PencilCase) und die Tests bauen darauf.
 */

export const TOOL_MIME = 'application/x-abgen-tool';

export type ThemeId = 'schreiben' | 'ueben' | 'gestalten' | 'bilder' | 'seiten';
export type InsertThemeId = Exclude<ThemeId, 'seiten'>;

export interface Theme {
  id: ThemeId;
  label: string;
  icon: ReactElement;
}

export const THEMES: readonly Theme[] = [
  { id: 'schreiben', label: 'Schreiben', icon: <PencilSimpleLineIcon /> },
  { id: 'ueben', label: 'Üben', icon: <PuzzlePieceIcon /> },
  { id: 'gestalten', label: 'Gestalten', icon: <PaintBrushIcon /> },
  { id: 'bilder', label: 'Bilder', icon: <ImagesIcon /> },
  { id: 'seiten', label: 'Seiten', icon: <FilesIcon /> },
];

export type CatalogToolType = 'shape' | 'task' | 'grid';

export type PaletteAction =
  | { kind: 'insert'; type: ToolType; options?: CreateItemOptions }
  | { kind: 'catalog'; type: CatalogToolType }
  | { kind: 'image'; tab: 'upload' | ImageSource }
  | { kind: 'library' }
  | { kind: 'template' }
  | { kind: 'recentImage'; assetId: string };

export interface PaletteEntry {
  key: string;
  theme: InsertThemeId;
  label: string;
  hint: string;
  icon: ReactElement;
  action: PaletteAction;
  /** Zwischenüberschrift in der Auswahl, z. B. „Fertige Bausteine“. */
  section?: string;
  /** Passender Befehl aus commands.ts (Menü-Abdeckung). */
  commandId?: string;
}

interface Tool {
  type: ToolType;
  label: string;
  hint: string;
  icon: ReactElement;
}

/** Alle Feldtypen, die man einfügen kann (früher die Feldliste links). */
export const TOOLS: readonly Tool[] = [
  { type: 'text', label: 'Text', hint: 'Textfeld mit Formatierung', icon: <TextTIcon /> },
  {
    type: 'bubble',
    label: 'Sprechblase',
    hint: 'Sprechblase oder Gedankenwolke',
    icon: <ChatCircleIcon />,
  },
  {
    type: 'linedText',
    label: 'Lineatur',
    hint: 'Schreiblineatur Klasse 1–4',
    icon: <TextAlignLeftIcon />,
  },
  {
    type: 'grid',
    label: 'Karofeld',
    hint: 'Kästchen, Punkte, Kreise, isometrisch',
    icon: <GridFourIcon />,
  },
  { type: 'table', label: 'Tabelle', hint: 'Tabelle mit Rahmen je Linie', icon: <TableIcon /> },
  {
    type: 'shape',
    label: 'Form',
    hint: 'Linie, Pfeil, Rechteck, Kreis, Stern …',
    icon: <ShapesIcon />,
  },
  {
    type: 'image',
    label: 'Bild',
    hint: 'Bild hochladen (PNG, JPG, SVG, WebP)',
    icon: <ImageIcon />,
  },
  {
    type: 'task',
    label: 'Aufgabe',
    hint: 'Rechenpäckchen, Zahlenmauer, Zahlenhaus',
    icon: <MathOperationsIcon />,
  },
  {
    type: 'wordSearch',
    label: 'Wortsuche',
    hint: 'Wortsuchrätsel mit eigener Wortliste',
    icon: <MagnifyingGlassIcon />,
  },
  {
    type: 'letterCloud',
    label: 'Schüttelwort',
    hint: 'Buchstaben verteilt in Motiv oder Reihe',
    icon: <ShuffleIcon />,
  },
  {
    type: 'solutionText',
    label: 'Textlösung',
    hint: 'Lösungswort auf dem Lösungsblatt',
    icon: <TextUnderlineIcon />,
  },
  {
    type: 'selfCheck',
    label: 'Selbstkontrolle',
    hint: 'Lösungen mit Ablenkern zum Abhaken',
    icon: <CheckSquareIcon />,
  },
  {
    type: 'pictogram',
    label: 'Piktogramm',
    hint: 'Symbol für den Arbeitsauftrag',
    icon: <ScissorsIcon />,
  },
  { type: 'chart', label: 'Diagramm', hint: 'Säulen, Balken oder Kreis', icon: <ChartBarIcon /> },
  {
    type: 'formula',
    label: 'Formel',
    hint: 'Bruch, Potenz, Wurzel (AsciiMath)',
    icon: <FunctionIcon />,
  },
  { type: 'qr', label: 'QR-Code', hint: 'QR-Code zu einer Adresse', icon: <QrCodeIcon /> },
  {
    type: 'numbering',
    label: 'Nummer',
    hint: 'Aufgabennummer, fortlaufend',
    icon: <ListNumbersIcon />,
  },
];

const CATALOG_TYPES: readonly ToolType[] = ['shape', 'task', 'grid'];

const COMMAND_OF: Partial<Record<ToolType, string>> = {
  text: 'insert.text',
  bubble: 'insert.bubble',
  linedText: 'insert.linedText',
  grid: 'insert.grid',
  table: 'insert.table',
  shape: 'insert.shape',
  task: 'insert.task',
  numbering: 'insert.numbering',
};

const THEME_TYPES: Record<Exclude<InsertThemeId, 'bilder'>, ToolType[]> = {
  schreiben: ['text', 'bubble', 'linedText', 'grid', 'formula'],
  ueben: ['task', 'wordSearch', 'letterCloud', 'solutionText', 'selfCheck', 'numbering'],
  gestalten: ['shape', 'table', 'chart', 'pictogram', 'qr'],
};

function toolEntry(theme: InsertThemeId, tool: Tool): PaletteEntry {
  const commandId = COMMAND_OF[tool.type];
  return {
    key: tool.type,
    theme,
    label: tool.label,
    hint: tool.hint,
    icon: tool.icon,
    action: CATALOG_TYPES.includes(tool.type)
      ? { kind: 'catalog', type: tool.type as CatalogToolType }
      : { kind: 'insert', type: tool.type },
    ...(commandId ? { commandId } : {}),
  };
}

const tool = (type: ToolType): Tool => TOOLS.find((entry) => entry.type === type)!;

const EXTRA: Record<InsertThemeId, PaletteEntry[]> = {
  schreiben: [],
  ueben: [
    {
      key: 'library',
      theme: 'ueben',
      label: 'Bibliothek',
      hint: 'Fertige Bausteine aus deiner Bibliothek',
      icon: <BooksIcon />,
      action: { kind: 'library' },
      section: 'Fertige Bausteine',
      commandId: 'insert.library',
    },
    {
      key: 'template',
      theme: 'ueben',
      label: 'Vorlage einfügen',
      hint: 'Seiten einer Vorlage hinter die aktuelle Seite setzen',
      icon: <FilesIcon />,
      action: { kind: 'template' },
      section: 'Fertige Bausteine',
    },
  ],
  gestalten: [],
  bilder: [
    {
      key: 'image-search',
      theme: 'bilder',
      label: 'Bild suchen',
      hint: 'ARASAAC, BildWort und Schulgalerie',
      icon: <MagnifyingGlassIcon />,
      action: { kind: 'image', tab: 'arasaac' },
    },
    {
      key: 'image-upload',
      theme: 'bilder',
      label: 'Hochladen',
      hint: 'Bild hochladen (PNG, JPG, SVG, WebP)',
      icon: <UploadSimpleIcon />,
      action: { kind: 'image', tab: 'upload' },
    },
    {
      key: 'image-phone',
      theme: 'bilder',
      label: 'Vom Smartphone',
      hint: 'Foto per QR-Code vom Smartphone schicken',
      icon: <DeviceMobileIcon />,
      action: { kind: 'image', tab: 'upload' },
    },
  ],
};

/** Einträge eines Themas in Anzeigereihenfolge. */
export function entriesFor(theme: InsertThemeId): PaletteEntry[] {
  const fields =
    theme === 'bilder' ? [] : THEME_TYPES[theme].map((type) => toolEntry(theme, tool(type)));
  return [...fields, ...EXTRA[theme]];
}

/** Thema, in dem ein Feldtyp steht (Bild → Bilder). */
export function themeOf(type: string): InsertThemeId | null {
  if (type === 'image' || type === 'solutionImage') return 'bilder';
  for (const [theme, types] of Object.entries(THEME_TYPES))
    if ((types as string[]).includes(type)) return theme as InsertThemeId;
  return null;
}

/** Varianten (Formen, Raster, Aufgabenarten) zum direkten Einfügen. */
function variants(): PaletteEntry[] {
  return [
    ...SHAPE_KINDS.map((entry): PaletteEntry => ({
      key: `shape-${entry.kind}`,
      theme: 'gestalten',
      label: entry.label,
      hint: 'Form',
      icon: entry.icon,
      action: { kind: 'insert', type: 'shape', options: { shapeKind: entry.kind } },
    })),
    ...GRID_DISPLAYS.map((entry): PaletteEntry => ({
      key: `grid-${entry.display}`,
      theme: 'schreiben',
      label: entry.label,
      hint: 'Karofeld',
      icon: entry.icon,
      action: { kind: 'insert', type: 'grid', options: { display: entry.display } },
    })),
    ...TASK_KINDS.map((entry): PaletteEntry => ({
      key: `task-${entry.kind}`,
      theme: 'ueben',
      label: entry.label,
      hint: 'Aufgabe',
      icon: <MathOperationsIcon />,
      action: { kind: 'insert', type: 'task', options: { taskKind: entry.kind } },
    })),
  ];
}

/** Suche über alle Themen und Varianten (ohne Groß-/Kleinschreibung). */
export function searchPalette(query: string): PaletteEntry[] {
  const needle = query.trim().toLocaleLowerCase('de');
  if (!needle) return [];
  const all = [
    ...(['schreiben', 'ueben', 'gestalten', 'bilder'] as const).flatMap((theme) =>
      entriesFor(theme),
    ),
    ...variants(),
  ];
  return all.filter((entry) =>
    `${entry.label} ${entry.hint}`.toLocaleLowerCase('de').includes(needle),
  );
}

/**
 * Bilder, die im Blatt schon vorkommen – zuletzt eingefügte zuerst (Seiten und
 * Felder von hinten gelesen), ohne Doppelte.
 */
export function recentImages(document: WorksheetDocument, limit = 8): PaletteEntry[] {
  const seen = new Set<string>();
  const entries: PaletteEntry[] = [];
  for (const page of [...document.pages].reverse()) {
    for (const item of [...page.items].reverse()) {
      if (item.type !== 'image' || seen.has(item.assetId)) continue;
      const asset = document.assets[item.assetId];
      if (!asset) continue;
      seen.add(item.assetId);
      entries.push({
        key: `recent-${asset.id}`,
        theme: 'bilder',
        label: asset.meta.name,
        hint: 'Noch einmal einfügen',
        icon: <ImageIcon />,
        action: { kind: 'recentImage', assetId: asset.id },
        section: 'Zuletzt benutzt',
      });
      if (entries.length >= limit) return entries;
    }
  }
  return entries;
}
