import {
  FONTS,
  type Color,
  LEVELS,
  type Level,
  type FontId,
  type FontRef,
  type Item,
  type Mm,
  type PageSetup,
  type WorksheetDocument,
} from '@abgen/model';

/**
 * Ausgabeart: Der Editor zeichnet dasselbe Dokument wie Druck, Lösungsblatt
 * und Tafelbild (Anhang A.1, Grundsatz 1).
 */
export type RenderMode = 'edit' | 'print' | 'solution' | 'board';

export interface RenderContext {
  document: WorksheetDocument;
  pageIndex: number;
  mode: RenderMode;
  /** Adresse einer Asset-Datei (Bild, Ton). */
  assetUrl?: ((assetId: string) => string | undefined) | undefined;
  /** Vorberechnete Nummern der Nummerierungsfelder (Feld-ID → Text). */
  numbers?: ReadonlyMap<string, string> | undefined;
  /** Textfluss-Ketten (Feld-ID → Versatz im Fließtext). */
  flow?: ReadonlyMap<string, FlowSlice> | undefined;
  /** Persönliches Silbenwörterbuch der Lehrkraft (Phase 5.1). */
  personalSyllables?: Record<string, string> | undefined;
  /** Variante für Effekte und Aufgaben mit Zufall (Phase 4.2). */
  variantIndex?: number | undefined;
  /**
   * Blatt einer Lerngruppe: zeigt nur Felder dieser Lerngruppe und die ohne
   * Angabe. `undefined` zeigt alles.
   */
  level?: Level | undefined;
  /** Lerngruppen-Zeichen neben den Feldern zeichnen (nur im Editor). */
  showLevelMarks?: boolean | undefined;
}

/** Zeichen der Lerngruppen (Anhang A.4). */
export const LEVEL_MARK: Record<Level, string> = {
  basic: '★',
  standard: '★★',
  advanced: '★★★',
};

/** Erscheint ein Feld auf dem Blatt dieser Lerngruppe? Ohne Lerngruppe: überall. */
export function matchesLevel(item: Item, level: Level | undefined): boolean {
  if (!level || !item.levels || item.levels.length === 0) return true;
  return item.levels.includes(level);
}

/** Lerngruppen, die im Dokument vorkommen – in der Reihenfolge ★, ★★, ★★★. */
export function levelsUsed(doc: WorksheetDocument): Level[] {
  const used = new Set(
    doc.pages.flatMap((page) => page.items.flatMap((item) => item.levels ?? [])),
  );
  return LEVELS.filter((level) => used.has(level));
}

/** Kennzeichen eines Feldes im Editor, z. B. „★ ★★★“. */
export function levelMarks(levels: readonly Level[] | undefined): string {
  return LEVELS.filter((level) => levels?.includes(level))
    .map((level) => LEVEL_MARK[level])
    .join(' ');
}

/** CSS-Familienname einer Allowlist-Schrift. */
export function cssFontFamily(id: FontId): string {
  return `'${FONTS[id].cssFamily}', 'Andika', sans-serif`;
}

export function fontStyle(
  ref: FontRef | undefined,
  fallback: FontRef,
): { fontFamily: string; fontWeight?: number; fontStyle?: 'italic' } {
  const value = ref ?? fallback;
  return {
    fontFamily: cssFontFamily(value.family),
    ...(value.weight ? { fontWeight: value.weight } : {}),
    ...(value.italic ? { fontStyle: 'italic' as const } : {}),
  };
}

const PLACE_VALUE_KEYS = {
  'placeValue.ones': 'ones',
  'placeValue.tens': 'tens',
  'placeValue.hundreds': 'hundreds',
  'placeValue.thousands': 'thousands',
} as const;

/** Standardfarben, wenn das Dokument keine Token-Farben festlegt. */
export const FALLBACK_COLORS = {
  solution: '#c0392b',
  text: '#1a1a1a',
  accent: '#1f5fbf',
  placeValue: {
    ones: '#1f5fbf',
    tens: '#c0392b',
    hundreds: '#2b9e63',
    thousands: '#8e44ad',
  },
} as const;

/** Farb-Token in einen Farbwert auflösen (Anhang A.1). */
export function resolveColor(color: Color | null | undefined, setup: PageSetup): string {
  if (!color) return FALLBACK_COLORS.text;
  if (color.startsWith('#')) return color;
  if (color === 'solution') {
    const value = setup.solutionColor;
    if (value && value.startsWith('#')) return value;
    return FALLBACK_COLORS.solution;
  }
  if (color === 'text') return FALLBACK_COLORS.text;
  if (color === 'accent') return FALLBACK_COLORS.accent;
  const place = PLACE_VALUE_KEYS[color as keyof typeof PLACE_VALUE_KEYS];
  if (place) {
    return setup.placeValueColors?.[place] ?? FALLBACK_COLORS.placeValue[place];
  }
  return FALLBACK_COLORS.text;
}

/**
 * Stellenwertfarben (Phase 6.4): Ist die Seitenoption gesetzt, bekommt jede
 * Ziffer die Farbe ihrer Stelle – Einer, Zehner, Hunderter, Tausender.
 */
export function placeValueParts(
  value: string | number,
  setup: PageSetup,
): { text: string; color: string }[] | null {
  if (!setup.placeValueAll || !setup.placeValueColors) return null;
  const text = String(value);
  if (!/^\d+$/u.test(text)) return null;
  const order = ['ones', 'tens', 'hundreds', 'thousands'] as const;
  return [...text].map((digit, index) => {
    const place = order[Math.min(order.length - 1, text.length - 1 - index)]!;
    return { text: digit, color: resolveColor(`placeValue.${place}` as Color, setup) };
  });
}

/** Linienstärke mit dem Dokumentfaktor (`setup.lineWeight`). */
export function lineWeight(weight: number | undefined, setup: PageSetup): Mm {
  return Math.round((weight ?? 0.3) * setup.lineWeight * 100) / 100;
}

/** Sichtbarkeit eines Feldes in der jeweiligen Ausgabe (A.4 `hidden`). */
export function isVisible(item: Item, mode: RenderMode): boolean {
  if (!item.hidden) return true;
  if (mode === 'board') return !item.hidden.board;
  return !item.hidden.paper;
}

/**
 * Nummern der Nummerierungsfelder über alle Seiten hinweg: Felder zählen in
 * Seiten- und Ebenenreihenfolge, manuelle Werte überschreiben die Zählung
 * (Phase 2.6).
 */
export function numberingMap(document: WorksheetDocument): Map<string, string> {
  const result = new Map<string, string>();
  let counter = 0;
  for (const page of document.pages) {
    for (const item of page.items) {
      if (item.type !== 'numbering') continue;
      if (!item.auto) {
        result.set(item.id, item.value ?? '');
        continue;
      }
      if (item.start !== undefined) counter = item.start - 1;
      counter += 1;
      result.set(item.id, formatNumber(counter, item.format ?? 'n.'));
    }
  }
  return result;
}

export function formatNumber(value: number, format: 'n.' | 'n)' | '(n)' | 'n'): string {
  switch (format) {
    case 'n.':
      return `${value}.`;
    case 'n)':
      return `${value})`;
    case '(n)':
      return `(${value})`;
    default:
      return String(value);
  }
}

/**
 * Textfluss (Phase 2.1): Felder, die über `flowTo` verbunden sind, bilden eine
 * Kette. Das Folgefeld zeigt denselben Text, nur um die Höhe der vorherigen
 * Felder nach oben versetzt – so läuft der Text weiter, ohne ihn zu teilen.
 * Voraussetzung ist gleiche Breite und Schrift in der Kette.
 */
export interface FlowSlice {
  /** Feld, in dem der Text beginnt. */
  rootId: string;
  /** Versatz nach oben in mm. */
  shift: Mm;
}

export function flowChains(document: WorksheetDocument): Map<string, FlowSlice> {
  const result = new Map<string, FlowSlice>();
  const items = new Map<string, Item>();
  for (const page of document.pages) {
    for (const item of page.items) items.set(item.id, item);
  }

  const innerHeight = (item: Item): Mm => {
    const padding = 'padding' in item && item.padding !== undefined ? item.padding : 1;
    return Math.max(item.height - padding * 2, 0);
  };

  const targets = new Set<string>();
  for (const item of items.values()) {
    if ((item.type === 'text' || item.type === 'bubble') && item.flowTo) targets.add(item.flowTo);
  }

  for (const item of items.values()) {
    if (item.type !== 'text' && item.type !== 'bubble') continue;
    if (!item.flowTo || targets.has(item.id)) continue; // nur Kettenanfänge
    let shift = 0;
    let current: Item | undefined = item;
    const seen = new Set<string>([item.id]);
    while (current && (current.type === 'text' || current.type === 'bubble') && current.flowTo) {
      shift += innerHeight(current);
      const next: Item | undefined = items.get(current.flowTo);
      if (!next || seen.has(next.id)) break; // Zyklen abfangen
      seen.add(next.id);
      result.set(next.id, { rootId: item.id, shift });
      current = next;
    }
  }
  return result;
}
