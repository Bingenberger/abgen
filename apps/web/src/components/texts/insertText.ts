import { LINEATURE_STYLE, type RichText } from '@abgen/model';
import { contentBox, frameHeaderHeight } from '@abgen/render';
import { insertItem, setItemRect } from '../../state/actions.js';
import { findItem, useEditorStore } from '../../state/editorStore.js';
import { useSelectionStore } from '../../state/selectionStore.js';
import { useViewStore } from '../../state/viewStore.js';

/** Ein Text der Bibliothek, wie ihn der Server liefert (`@abgen/text`, `LibraryText`). */
export interface LibraryTextEntry {
  id: string;
  title: string;
  topic: string;
  grade: 1 | 2 | 3 | 4;
  type: string;
  focus: string[];
  variants: Partial<Record<TextLength, string>>;
  solution?: string;
}

export type TextLength = 'kurz' | 'mittel' | 'lang';

/** Absätze (Leerzeile) bzw. Gedichtzeilen (Zeilenumbruch) einer Fassung. */
function blocks(entry: LibraryTextEntry, length: TextLength): string[] {
  const body = entry.variants[length] ?? '';
  const split = entry.type === 'gedicht' ? /\n+/u : /\n\s*\n/u;
  return body
    .split(split)
    .map((block) => block.replace(/\s*\n\s*/gu, ' ').trim())
    .filter(Boolean);
}

/** Inhalt des Textfelds: Titel fett, dann je Absatz/Zeile ein Absatz. Nie die Rätsellösung. */
export function textContent(entry: LibraryTextEntry, length: TextLength): RichText {
  return {
    type: 'doc',
    content: [
      {
        type: 'paragraph',
        content: [{ type: 'text', text: entry.title, marks: [{ type: 'bold' }] }],
      },
      ...blocks(entry, length).map((text) => ({
        type: 'paragraph',
        content: [{ type: 'text', text }],
      })),
    ],
  } as RichText;
}

/** Ungefähre Breite eines handgeschriebenen Buchstabens je Klasse (mm). */
const HAND_CHAR_MM: Record<1 | 2 | 3 | 4, number> = {
  1: LINEATURE_STYLE[1].rowHeight * 0.55,
  2: LINEATURE_STYLE[2].rowHeight * 0.55,
  3: 2.4,
  4: 2.0,
};

/** Grobe Zahl der Schreibzeilen für einen Abschreibtext, plus eine Reservezeile. */
export function copyRows(text: string, grade: 1 | 2 | 3 | 4, widthMm: number): number {
  const perRow = Math.max(10, Math.floor(widthMm / HAND_CHAR_MM[grade]));
  const chars = text.replace(/\s+/gu, ' ').trim().length;
  return Math.ceil(chars / perRow) + 1;
}

/**
 * Lage von Text und Schreiblinien: möglichst ab `preferredTop`, sonst so weit oben, dass alles
 * auf die Seite passt; reicht der Platz nicht, werden die Zeilen gekürzt (mindestens eine).
 */
export function copyLayout(input: {
  textHeight: number;
  rows: number;
  pitch: number;
  boxHeight: number;
  preferredTop: number;
  /** Darüber liegt die Kopfzeile des Seitenrahmens. */
  minTop?: number;
}): { top: number; rows: number } {
  const { textHeight, pitch, boxHeight } = input;
  const minTop = input.minTop ?? 0;
  const space = 2;
  const fitRows = Math.floor((boxHeight - minTop - textHeight - space) / pitch);
  const rows = Math.max(1, Math.min(input.rows, fitRows));
  const total = textHeight + space + rows * pitch;
  const top = Math.max(minTop, Math.min(input.preferredTop, boxHeight - total));
  return { top: Math.round(top * 10) / 10, rows };
}

/** Erste Höhe des Textfelds, bis die Seite die echte gemessen hat (12 pt, etwa 7 mm je Zeile). */
function roughHeight(entry: LibraryTextEntry, length: TextLength, width: number): number {
  const perLine = Math.max(20, Math.floor(width / 2.8));
  const lines = [entry.title, ...blocks(entry, length)].reduce(
    (sum, block) => sum + Math.max(1, Math.ceil(block.length / perLine)),
    0,
  );
  return Math.round((lines * 7.4 + 2) * 10) / 10;
}

const nextFrame = () =>
  new Promise<void>((resolve) =>
    typeof requestAnimationFrame === 'function'
      ? requestAnimationFrame(() => resolve())
      : setTimeout(resolve, 16),
  );

/** Höhe eines Feldes, sobald „Höhe folgt dem Inhalt“ sie gemessen hat (höchstens etwa 1 s). */
async function settledHeight(id: string): Promise<number | null> {
  let last: number | null = null;
  let stable = 0;
  for (let frame = 0; frame < 60 && stable < 4; frame += 1) {
    await nextFrame();
    const height = findItem(useEditorStore.getState().document, id)?.item.height ?? null;
    stable = height === last ? stable + 1 : 0;
    last = height;
  }
  return last;
}

/** Unterkante der Kopfzeile des Seitenrahmens („Name / Datum“), sonst 0. */
function headerBottom(pageIndex: number): number {
  const document_ = useEditorStore.getState().document;
  const frameId = document_.pages[pageIndex]?.frameId;
  const frame = frameId ? document_.frames[frameId] : undefined;
  return frame ? Math.round((frameHeaderHeight(frame) + 2) * 10) / 10 : 0;
}

/**
 * Text einfügen: als Lesetext (Textfeld) oder als Abschreibtext (Textfeld und darunter
 * Schreiblinien in der Lineatur der Textklasse). Gibt die IDs der neuen Felder zurück.
 * Beim Abschreibtext richten sich die Linien nach der gemessenen Höhe des Textes.
 */
export async function insertLibraryText(
  entry: LibraryTextEntry,
  length: TextLength,
  mode: 'read' | 'copy',
): Promise<string[]> {
  const { document: document_ } = useEditorStore.getState();
  const { pageIndex } = useSelectionStore.getState();
  const box = contentBox(document_.setup, pageIndex);
  const width = Math.min(170, box.width);
  const x = Math.round((box.width - width) / 2);
  const rough = roughHeight(entry, length, width);
  const content = textContent(entry, length);
  const center = useViewStore.getState().visibleCenter?.() ?? null;
  const minTop = headerBottom(pageIndex);

  const grade = entry.grade;
  const style = LINEATURE_STYLE[grade];
  const pitch = style.rowHeight + style.gap;
  const wanted = mode === 'copy' ? copyRows(blocks(entry, length).join(' '), grade, width) : 0;
  const wish = center ? center.y - (rough + (mode === 'copy' ? 2 + wanted * pitch : 0)) / 2 : 0;
  const first = copyLayout({
    textHeight: rough,
    rows: Math.max(1, wanted),
    pitch,
    boxHeight: box.height,
    preferredTop: wish,
    minTop,
  });

  const text = insertItem('text', {
    rect: { x, y: first.top, width, height: rough },
    patch: { content, autoHeight: true },
    write: false,
  });
  if (mode === 'read') return [text];

  const measured = (await settledHeight(text)) ?? rough;
  const layout = copyLayout({
    textHeight: measured,
    rows: wanted,
    pitch,
    boxHeight: box.height,
    preferredTop: first.top,
    minTop,
  });
  if (layout.top !== first.top) {
    setItemRect(text, { x, y: layout.top, width, height: measured });
  }
  const lined = insertItem('linedText', {
    grade,
    rect: {
      x,
      y: Math.round((layout.top + measured + 2) * 10) / 10,
      width,
      height: Math.round((layout.rows * pitch - style.gap + 1) * 10) / 10,
    },
  });
  useSelectionStore.getState().select([text, lined]);
  return [text, lined];
}
