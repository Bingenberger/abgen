import { richTextToPlain, type WorksheetDocument, type Item } from '@abgen/model';
import { unknownWords, type Speller } from './spellcheck.js';

/** Text eines Feldes, auch aus Tabellenzellen. */
export function itemText(item: Item): string {
  if (item.type === 'text' || item.type === 'bubble') {
    return richTextToPlain(item.content);
  }
  if (item.type === 'table') {
    return item.cells
      .flat()
      .map((cell) => richTextToPlain(cell.content))
      .join('\n');
  }
  return '';
}

export function hasText(item: Item): boolean {
  return ['text', 'bubble', 'table'].includes(item.type);
}

/** Ein unbekanntes Wort in einem Feld. */
export interface Finding {
  word: string;
  pageIndex: number;
  itemId: string;
  /** Vorkommen im Feld. */
  count: number;
}

/**
 * Unbekannte Wörter im ganzen Dokument: ein Eintrag je Feld und Wort, in der
 * Reihenfolge Seite → Feld → erstes Vorkommen.
 */
export function documentFindings(
  document: WorksheetDocument,
  checker: Pick<Speller, 'correct'>,
  personal: ReadonlySet<string>,
): Finding[] {
  const findings: Finding[] = [];
  document.pages.forEach((page, pageIndex) => {
    for (const item of page.items) {
      if (!hasText(item)) continue;
      const counts = new Map<string, number>();
      for (const span of unknownWords(itemText(item), checker, personal))
        counts.set(span.word, (counts.get(span.word) ?? 0) + 1);
      for (const [word, count] of counts)
        findings.push({ word, pageIndex, itemId: item.id, count });
    }
  });
  return findings;
}
