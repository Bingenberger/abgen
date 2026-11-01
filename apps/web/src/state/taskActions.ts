import type { Cell, TaskConfig, TaskItem, TaskKind } from '@abgen/model';
import { generateTask, solveTask, type Warning } from '@abgen/generators';
import { useEditorStore, itemsOnPage } from './editorStore.js';
import { useSelectionStore } from './selectionStore.js';
import { defaultTaskConfig } from './factories.js';

const editor = () => useEditorStore.getState();
const selection = () => useSelectionStore.getState();

/** Hinweise des letzten Erzeugens je Feld (Oberflächenzustand, kein Dokument). */
const warnings = new Map<string, Warning[]>();

/**
 * Zellen, die die Lehrkraft im manuellen Modus selbst gefüllt hat. Sie bleiben
 * stehen; alle übrigen Lösungszellen werden bei jeder Änderung neu berechnet.
 */
const typedCells = new Map<string, Set<string>>();

function markTyped(itemId: string, slot: string, filled: boolean): Set<string> {
  const slots = typedCells.get(itemId) ?? new Set<string>();
  if (filled) slots.add(slot);
  else slots.delete(slot);
  typedCells.set(itemId, slots);
  return slots;
}

export function taskWarnings(itemId: string): Warning[] {
  return warnings.get(itemId) ?? [];
}

function findTask(itemId: string): { item: TaskItem; pageIndex: number } | null {
  const document_ = editor().document;
  for (const [pageIndex, page] of document_.pages.entries()) {
    const item = page.items.find((candidate) => candidate.id === itemId);
    if (item?.type === 'task') return { item, pageIndex };
  }
  return null;
}

/**
 * Aufgabe neu erzeugen (Phase 3.2). `reroll` erhöht den Reseed-Zähler, damit
 * dieselbe Konfiguration eine andere Aufgabe ergibt (Anhang A.6).
 */
export function regenerateTask(itemId: string, options: { reroll?: boolean } = {}): void {
  const found = findTask(itemId);
  if (!found) return;
  const document_ = editor().document;
  const next: TaskItem = options.reroll
    ? {
        ...found.item,
        generator: { ...found.item.generator, reseed: found.item.generator.reseed + 1 },
      }
    : found.item;

  const result = generateTask(document_, next);
  warnings.set(itemId, result.warnings);

  editor().apply(options.reroll ? 'Aufgabe neu würfeln' : 'Aufgabe erzeugen', (draft) => {
    const item = draft.pages[found.pageIndex]?.items.find((candidate) => candidate.id === itemId);
    if (!item || item.type !== 'task') return;
    if (options.reroll) item.generator.reseed += 1;
    item.resolved = result.cells;
  });
}

/** Alle Aufgabenfelder des Blattes neu würfeln (Phase 3.2). */
export function rerollAllTasks(): void {
  const document_ = editor().document;
  const results = new Map<string, Cell[]>();
  for (const page of document_.pages) {
    for (const item of page.items) {
      if (item.type !== 'task' || item.mode !== 'generated' || item.locked) continue;
      const next: TaskItem = {
        ...item,
        generator: { ...item.generator, reseed: item.generator.reseed + 1 },
      };
      const result = generateTask(document_, next);
      warnings.set(item.id, result.warnings);
      results.set(item.id, result.cells);
    }
  }
  if (results.size === 0) return;

  editor().apply('Blatt neu würfeln', (draft) => {
    for (const page of draft.pages) {
      for (const item of page.items) {
        const cells = results.get(item.id);
        if (!cells || item.type !== 'task') continue;
        item.generator.reseed += 1;
        item.resolved = cells;
      }
    }
  });
}

/** Aufgabenart wechseln: Vorgaben setzen und neu erzeugen. */
export function setTaskKind(itemId: string, kind: TaskKind): void {
  const found = findTask(itemId);
  if (!found) return;
  editor().apply('Aufgabenart ändern', (draft) => {
    const item = draft.pages[found.pageIndex]?.items.find((candidate) => candidate.id === itemId);
    if (!item || item.type !== 'task') return;
    item.kind = kind;
    item.config = defaultTaskConfig(kind);
    item.generator = { version: `${kind}@1.0.0`, reseed: 0 };
    item.resolved = [];
  });
  regenerateTask(itemId);
}

/** Einstellung einer Aufgabe ändern und das Ergebnis neu erzeugen. */
export function setTaskConfig(itemId: string, patch: Partial<TaskConfig>): void {
  const found = findTask(itemId);
  if (!found) return;
  editor().apply('Aufgabe einstellen', (draft) => {
    const item = draft.pages[found.pageIndex]?.items.find((candidate) => candidate.id === itemId);
    if (!item || item.type !== 'task') return;
    Object.assign(item.config, patch);
  });
  if (findTask(itemId)?.item.mode === 'generated') regenerateTask(itemId);
}

export function setTaskMode(itemId: string, mode: 'generated' | 'manual'): void {
  typedCells.delete(itemId);
  const found = findTask(itemId);
  if (!found) return;
  editor().apply('Modus wechseln', (draft) => {
    const item = draft.pages[found.pageIndex]?.items.find((candidate) => candidate.id === itemId);
    if (!item || item.type !== 'task') return;
    item.mode = mode;
  });
  if (mode === 'generated') regenerateTask(itemId);
}

export function setTaskDisplay(itemId: string, patch: Record<string, unknown>): void {
  const found = findTask(itemId);
  if (!found) return;
  editor().apply('Darstellung ändern', (draft) => {
    const item = draft.pages[found.pageIndex]?.items.find((candidate) => candidate.id === itemId);
    if (!item || item.type !== 'task') return;
    Object.assign(item.display, patch);
  });
  if (found.item.mode === 'generated') regenerateTask(itemId);
}

/**
 * Zelle von Hand füllen (Phase 3.2). Im manuellen Modus werden danach die
 * eindeutig bestimmten Zellen ergänzt.
 */
export function setTaskCell(itemId: string, slot: string, value: string): void {
  const found = findTask(itemId);
  if (!found) return;
  const parsed =
    value.trim() === ''
      ? null
      : /^[-+]?\d+(?:[.,]\d+)?$/.test(value.trim())
        ? Number(value.replace(',', '.'))
        : Number.NaN;
  const next: Cell['value'] =
    parsed === null || Number.isNaN(parsed) ? value.trim() || null : parsed;

  const typed = markTyped(itemId, slot, next !== null && next !== '');

  editor().apply(
    'Zelle ausfüllen',
    (draft) => {
      const item = draft.pages[found.pageIndex]?.items.find((candidate) => candidate.id === itemId);
      if (!item || item.type !== 'task') return;
      const cell = item.resolved.find((entry) => entry.slot === slot);
      if (cell) cell.value = next;
      else item.resolved.push({ slot, value: next, role: 'given' });

      if (
        item.mode === 'manual' &&
        [
          'operations',
          'numberWall',
          'numberHouse',
          'numberTriangle',
          'numberChain',
          'arrowChain',
          'arithmeticTable',
          'comparison',
        ].includes(item.kind)
      ) {
        // Berechnete Zellen verwerfen und neu ableiten, damit eine Änderung
        // unten auch oben ankommt (Phase 3.2).
        for (const entry of item.resolved) {
          if (entry.role === 'solution' && !typed.has(entry.slot)) entry.value = null;
        }
        item.resolved = solveTask(item, item.resolved);
      }
    },
    { coalesceKey: `cell-${itemId}-${slot}` },
  );
}

/** Rolle einer Zelle umschalten: vorgegeben ↔ Lücke. */
export function toggleCellRole(itemId: string, slot: string): void {
  const found = findTask(itemId);
  if (!found) return;
  editor().apply('Zelle umschalten', (draft) => {
    const item = draft.pages[found.pageIndex]?.items.find((candidate) => candidate.id === itemId);
    if (!item || item.type !== 'task') return;
    const cell = item.resolved.find((entry) => entry.slot === slot);
    if (!cell) return;
    cell.role = cell.role === 'given' ? 'solution' : 'given';
  });
}

/** Aufgabenfelder der aktuellen Seite (für Werkzeuge und Tests). */
export function tasksOnPage(): TaskItem[] {
  const { pageIndex } = selection();
  return itemsOnPage(editor().document, pageIndex).filter(
    (item): item is TaskItem => item.type === 'task',
  );
}
