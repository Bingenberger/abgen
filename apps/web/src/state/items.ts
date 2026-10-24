import { newId, type FontRef, type Item, type Mm } from '@abgen/model';
import type { Rect } from '@abgen/render';
import { firstBaseline } from '@abgen/render';

/** Deutsche Bezeichnungen der Feldtypen für Oberfläche und Ebenenliste. */
export const ITEM_TYPE_LABEL: Record<Item['type'], string> = {
  text: 'Text',
  bubble: 'Sprechblase',
  linedText: 'Lineatur',
  table: 'Tabelle',
  numbering: 'Nummerierung',
  image: 'Bild',
  shape: 'Form',
  qr: 'QR-Code',
  chart: 'Diagramm',
  formula: 'Formel',
  grid: 'Punkteraster',
  task: 'Aufgabe',
  solutionText: 'Textlösung',
  solutionImage: 'Bildlösung',
  selfCheck: 'Selbstkontrolle',
  wordSearch: 'Wortsuchrätsel',
  letterCloud: 'Schüttelwort',
  audio: 'Vorlesen',
  link: 'Link',
};

export function itemRect(item: Item): Rect {
  return { x: item.x, y: item.y, width: item.width, height: item.height };
}

export function assignRect(item: Item, rect: Rect): void {
  item.x = rect.x;
  item.y = rect.y;
  item.width = rect.width;
  item.height = rect.height;
}

/** Felder, die eine Schrift tragen – für das Eigenschaften-Panel. */
export function itemFont(item: Item): { font?: FontRef; fontSize?: number } | null {
  if ('font' in item || 'fontSize' in item) {
    const value = item as { font?: FontRef; fontSize?: number };
    return {
      ...(value.font ? { font: value.font } : {}),
      ...(value.fontSize ? { fontSize: value.fontSize } : {}),
    };
  }
  return null;
}

/** Felder mit Textgrundlinie (Text, Nummerierung, Lineatur – Phase 1.3). */
export function baselineOf(item: Item, defaultFontSize: number): Mm | undefined {
  if (item.type !== 'text' && item.type !== 'numbering' && item.type !== 'linedText') {
    return undefined;
  }
  const size = 'fontSize' in item && item.fontSize ? item.fontSize : defaultFontSize;
  return firstBaseline(itemRect(item), size);
}

/**
 * Platzhalter-Feld für Phase 1: eine rechteckige Form. Die eigentlichen
 * Feldwerkzeuge entstehen in Phase 2; zum Erproben von Auswahl, Verschieben,
 * Einrasten und Anordnen braucht der Editor jedoch Felder.
 */
export function createPlaceholderItem(rect: Rect): Item {
  return {
    id: newId(),
    type: 'shape',
    kind: 'rect',
    x: rect.x,
    y: rect.y,
    width: rect.width,
    height: rect.height,
    rotation: 0,
    locked: false,
    stroke: { color: '#4a5265', weight: 0.4 },
    fill: { kind: 'solid', color: '#e8ecf4' },
    params: {},
  };
}
