import type { Item, ItemType, WorksheetDocument } from '@abgen/model';
import { contentBox, sheetSize } from './geometry.js';

/** Farbe je Feldgruppe im Vorschaubild. */
const ITEM_FILL: Partial<Record<ItemType, string>> = {
  text: '#d7dce6',
  bubble: '#d7dce6',
  linedText: '#e3e7ef',
  numbering: '#d7dce6',
  table: '#dfe4ee',
  image: '#cfe3d4',
  shape: '#e6ddcf',
  grid: '#dfe4ee',
  task: '#cdd9f0',
  chart: '#cdd9f0',
  formula: '#cdd9f0',
  wordSearch: '#e8dcea',
  letterCloud: '#e8dcea',
  solutionText: '#f0dcd7',
  solutionImage: '#f0dcd7',
  selfCheck: '#f0dcd7',
  qr: '#dcdcdc',
  link: '#dcdcdc',
  audio: '#dcdcdc',
};

export interface PreviewOptions {
  /** Breite des Bildes in Pixeln; die Höhe folgt aus dem Seitenverhältnis. */
  width?: number;
  /** Ränder als gestrichelte Linie zeigen. */
  showMargins?: boolean;
}

function escapeXml(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
}

function itemShape(item: Item, offsetX: number, offsetY: number): string {
  const fill = ITEM_FILL[item.type] ?? '#dcdcdc';
  const x = (offsetX + item.x).toFixed(1);
  const y = (offsetY + item.y).toFixed(1);
  const rotation =
    item.rotation === 0
      ? ''
      : ` transform="rotate(${item.rotation.toFixed(1)} ${(offsetX + item.x + item.width / 2).toFixed(1)} ${(offsetY + item.y + item.height / 2).toFixed(1)})"`;
  return `<rect x="${x}" y="${y}" width="${item.width.toFixed(1)}" height="${item.height.toFixed(1)}" rx="0.8" fill="${fill}" stroke="#aab2c0" stroke-width="0.2"${rotation} />`;
}

/**
 * Schematisches Vorschaubild einer Seite als SVG – ohne Rasterung, damit die
 * Dokumentliste (Phase 1.7) ohne PDF-Dienst auskommt.
 */
export function pagePreviewSvg(
  doc: WorksheetDocument,
  pageIndex = 0,
  options: PreviewOptions = {},
): string {
  const page = doc.pages[pageIndex];
  const sheet = sheetSize(doc.setup);
  const box = contentBox(doc.setup, pageIndex);
  const width = options.width ?? 160;
  const height = Math.round((width * sheet.height) / sheet.width);

  const margins =
    options.showMargins === false
      ? ''
      : `<rect x="${box.x}" y="${box.y}" width="${box.width}" height="${box.height}" fill="none" stroke="#c9ced8" stroke-width="0.2" stroke-dasharray="1.5 1.5" />`;

  const items = (page?.items ?? []).map((item) => itemShape(item, box.x, box.y)).join('');

  return [
    `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}"`,
    ` viewBox="0 0 ${sheet.width} ${sheet.height}" role="img"`,
    ` aria-label="${escapeXml(`Vorschau: ${doc.meta.title}, Seite ${pageIndex + 1}`)}">`,
    `<rect x="0" y="0" width="${sheet.width}" height="${sheet.height}" fill="#ffffff" stroke="#c9ced8" stroke-width="0.3" />`,
    margins,
    items,
    '</svg>',
  ].join('');
}

/** Vorschaubild als Data-URL für `<img src>`. */
export function pagePreviewDataUrl(
  doc: WorksheetDocument,
  pageIndex = 0,
  options: PreviewOptions = {},
): string {
  const svg = pagePreviewSvg(doc, pageIndex, options);
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}
