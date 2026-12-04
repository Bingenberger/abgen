import type { TaskItem, WorksheetDocument } from '@abgen/model';
import { generateTask, hasGenerator } from './tasks.js';

/**
 * Varianten eines Arbeitsblatts (Phase 4.2). Dieselbe Vorlage, andere Zahlen:
 * Die Aufgaben werden mit `variantIndex` neu erzeugt, alles andere bleibt.
 */
export interface VariantOptions {
  /** 0 = das gespeicherte Blatt, 1 = Variante B, 2 = Variante C … */
  variantIndex?: number;
  /**
   * Zusätzlicher Seed je Druckauftrag. 0 bedeutet „stabil“: Der Ausdruck sieht
   * aus wie das gespeicherte Blatt. Ein anderer Wert würfelt alle Aufgaben neu,
   * ohne das Dokument zu ändern.
   */
  jobSeed?: number;
}

/** Buchstabe einer Variante: 0 → „A“, 1 → „B“ … */
export function variantLabel(variantIndex: number): string {
  if (variantIndex < 0) return 'A';
  if (variantIndex < 26) return String.fromCharCode(65 + variantIndex);
  return `A${variantIndex + 1}`;
}

/** Streut den Auftrags-Seed in den Dokument-Seed. */
function mixSeed(seed: number, jobSeed: number): number {
  if (jobSeed === 0) return seed;
  return (Math.imul(seed ^ jobSeed, 2654435761) >>> 0) % 2 ** 31;
}

function variantItem(document: WorksheetDocument, item: TaskItem, variantIndex: number): TaskItem {
  if (item.mode !== 'generated' || !hasGenerator(item.kind)) return item;
  const { cells } = generateTask(document, item, { variantIndex });
  // Lässt sich mit den Vorgaben nichts erzeugen, bleibt die gespeicherte Aufgabe stehen.
  return cells.length === 0 ? item : { ...item, resolved: cells };
}

/** Unbrauchbare Vorgaben (etwa von außen eingelesen) lassen die Aufgabe leer statt abzubrechen. */
function tryVariantItem(document: WorksheetDocument, item: TaskItem): TaskItem {
  try {
    return variantItem(document, item, 0);
  } catch {
    return item;
  }
}

/**
 * Noch leere Aufgabenfelder füllen. Vorlagen (Phase 4.3) speichern nur die
 * Vorgaben; die Zahlen entstehen beim Anlegen des Arbeitsblatts.
 */
export function fillTasks(document: WorksheetDocument): WorksheetDocument {
  return {
    ...document,
    pages: document.pages.map((page) => ({
      ...page,
      items: page.items.map((item) =>
        item.type === 'task' && item.resolved.length === 0 ? tryVariantItem(document, item) : item,
      ),
    })),
  };
}

/**
 * Dokument für eine Variante. Ohne Variante und ohne Auftrags-Seed wird das
 * Dokument unverändert zurückgegeben – der Ausdruck entspricht dann genau dem,
 * was im Editor steht.
 */
export function variantDocument(
  document: WorksheetDocument,
  { variantIndex = 0, jobSeed = 0 }: VariantOptions = {},
): WorksheetDocument {
  if (variantIndex === 0 && jobSeed === 0) return document;
  const seeded: WorksheetDocument = { ...document, seed: mixSeed(document.seed, jobSeed) };
  return {
    ...seeded,
    pages: seeded.pages.map((page) => ({
      ...page,
      items: page.items.map((item) =>
        item.type === 'task' ? variantItem(seeded, item, variantIndex) : item,
      ),
    })),
  };
}
