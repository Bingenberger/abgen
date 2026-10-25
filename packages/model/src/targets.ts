import type { Item } from './items.js';
import type { SolutionTarget, WorksheetDocument } from './document.js';

/**
 * Lösungsziele eines Blatts (Anhang A.7). Daraus baut der Player die
 * Eingabefelder: Jede gesuchte Zelle und jedes Lösungsfeld wird zu einem Ziel.
 * Die Liste wird nicht gespeichert, sondern aus dem Dokument abgeleitet – ein
 * Blatt aus Phase 6 ist damit ohne Änderung digital lösbar.
 */

export interface SolutionTargetWithPage extends SolutionTarget {
  pageIndex: number;
  /** Beschriftung für die Lösungsleiste (Vorlesen, Sortierung). */
  label: string;
}

/** Eingabeart eines Ziels; Bilder werden immer ausgewählt. */
function inputFor(item: Item): SolutionTarget['input'] {
  if (item.type === 'solutionImage') return 'choice';
  if (item.type === 'solutionText') return item.distractors.length > 0 ? 'dragDrop' : 'typed';
  return 'typed';
}

/** Alle Lösungsziele eines Dokuments in Seiten- und Feldreihenfolge. */
export function solutionTargets(document_: WorksheetDocument): SolutionTargetWithPage[] {
  const targets: SolutionTargetWithPage[] = [];

  document_.pages.forEach((page, pageIndex) => {
    for (const item of page.items) {
      if (item.hidden?.digital) continue;

      if (item.type === 'task') {
        for (const cell of item.resolved) {
          if (cell.role !== 'solution' || cell.value === null) continue;
          targets.push({
            itemId: item.id,
            slot: cell.slot,
            expected: cell.value,
            input: cell.distractors && cell.distractors.length > 0 ? 'dragDrop' : 'typed',
            pageIndex,
            label: String(cell.value),
          });
        }
        continue;
      }

      if (item.type === 'solutionText') {
        targets.push({
          itemId: item.id,
          expected: item.answer,
          ...(item.accept && item.accept.length > 0 ? { accept: item.accept } : {}),
          input: inputFor(item),
          pageIndex,
          label: item.answer,
        });
        continue;
      }

      if (item.type === 'solutionImage') {
        targets.push({
          itemId: item.id,
          expected: { assetId: item.correctAssetId },
          input: 'choice',
          pageIndex,
          label: document_.assets[item.correctAssetId]?.meta.name ?? 'Bild',
        });
      }
    }
  });

  return targets;
}

/** Schlüssel einer Antwort: Feld und – bei Aufgaben – die Zelle. */
export function targetKey(target: Pick<SolutionTarget, 'itemId' | 'slot'>): string {
  return target.slot ? `${target.itemId}:${target.slot}` : target.itemId;
}

/** Vergleicht eine Eingabe mit dem Ziel; Groß- und Kleinschreibung zählt nicht. */
export function isCorrect(target: SolutionTarget, answer: unknown): boolean {
  if (answer === null || answer === undefined || answer === '') return false;

  if (typeof target.expected === 'object') {
    return String(answer) === target.expected.assetId;
  }

  const given = String(answer).trim();
  const accepted = [String(target.expected), ...(target.accept ?? [])];
  return accepted.some(
    (value) =>
      value.trim().toLocaleLowerCase('de-DE') === given.toLocaleLowerCase('de-DE') ||
      (Number.isFinite(Number(value)) && Number(value) === Number(given)),
  );
}

/**
 * Wörter und Zahlen für die Lösungsleiste: die richtigen Lösungen der Seite
 * plus die Ablenker der Lösungsfelder. Optional sortiert oder
 * zusammengefasst (Assistenz, Phase 7.3).
 */
export function solutionBar(
  document_: WorksheetDocument,
  pageIndex: number,
  options: { sorted?: boolean; unique?: boolean } = {},
): string[] {
  const page = document_.pages[pageIndex];
  if (!page) return [];

  const entries: string[] = [];
  for (const item of page.items) {
    if (item.hidden?.digital) continue;
    if (item.type === 'solutionText') {
      entries.push(item.answer, ...item.distractors);
    }
    if (item.type === 'task') {
      for (const cell of item.resolved) {
        if (cell.role !== 'solution' || cell.value === null) continue;
        if (cell.distractors && cell.distractors.length > 0) {
          entries.push(String(cell.value), ...cell.distractors.map(String));
        }
      }
    }
  }

  const list = options.unique ? [...new Set(entries)] : entries;
  return options.sorted ? [...list].sort((a, b) => a.localeCompare(b, 'de-DE')) : list;
}
