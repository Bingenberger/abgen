import { produce } from 'immer';
import { fontStyle, lineatureTargets, snapTextToLineature } from '@abgen/render';
import type { TextItem, WorksheetDocument } from '@abgen/model';
import { baselineOffsetFor } from '../text/baseline.js';

/** Zeilenabstand ohne Angabe (Druck-CSS: `line-height: 1.3`). */
const DEFAULT_LINE_HEIGHT_PERCENT = 130;

function round1(value: number): number {
  return Math.round(value * 10) / 10;
}

function pendingTexts(document_: WorksheetDocument): TextItem[] {
  return document_.pages.flatMap((page) =>
    page.items.filter(
      (item): item is TextItem => item.type === 'text' && item.pendingLineatureFit === true,
    ),
  );
}

/**
 * Aus Lineaturen umgewandelte Textfelder (Migration 1→2) genau auf die
 * Schreiblinie setzen – mit der im Browser gemessenen Grundlinie – und die
 * Markierung entfernen. Ohne betroffene Felder kommt dasselbe Dokument zurück.
 * Läuft vor dem Laden in den Editor, erscheint also nicht in „Rückgängig“.
 */
export function settlePendingTextsNow(document_: WorksheetDocument): WorksheetDocument {
  if (pendingTexts(document_).length === 0) return document_;
  return produce(document_, (draft) => {
    for (const page of draft.pages) {
      for (const item of page.items) {
        if (item.type !== 'text' || item.pendingLineatureFit !== true) continue;
        delete item.pendingLineatureFit;
        if (item.rotation !== 0) continue;
        // Schrift und Zeilenabstand hat die Migration festgelegt (auch eigene Größen):
        // gemessen wird mit ihnen, korrigiert wird nur die Lage.
        const measure = baselineOffsetFor(item, document_);
        const fontSizePt = item.fontSize ?? document_.styles.defaultFontSize;
        const lineHeightPercent = item.lineHeightPercent ?? DEFAULT_LINE_HEIGHT_PERCENT;
        const fit = snapTextToLineature({
          rect: { x: item.x, y: item.y, width: item.width, height: item.height },
          targets: lineatureTargets(page.items, [item.id]),
          baselineOffset: () => measure(fontSizePt, lineHeightPercent),
        });
        if (fit) item.y = round1(fit.y);
      }
    }
  });
}

/** Wie {@link settlePendingTextsNow}, lädt aber zuerst die betroffenen Schriften. */
export async function settlePendingTexts(document_: WorksheetDocument): Promise<WorksheetDocument> {
  const texts = pendingTexts(document_);
  if (texts.length === 0) return document_;
  if (typeof document !== 'undefined' && document.fonts?.load) {
    const fonts = new Set(
      texts.map(
        (item) =>
          `${item.fontSize ?? document_.styles.defaultFontSize}pt ${
            fontStyle(item.font, document_.styles.defaultFont).fontFamily
          }`,
      ),
    );
    await Promise.all([...fonts].map((font) => document.fonts.load(font).catch(() => [])));
  }
  return settlePendingTextsNow(document_);
}
