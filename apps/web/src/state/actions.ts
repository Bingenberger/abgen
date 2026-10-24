import { newId, type Asset, type Item, type PMDoc, type WorksheetDocument } from '@abgen/model';
import {
  alignItems,
  boundingBox,
  distributeItems,
  matchSize,
  moveInOrder,
  PASTE_OFFSET,
  reorder,
  type AlignMode,
  type DistributeMode,
  type MatchSizeMode,
  type Rect,
  type ZOrderCommand,
} from '@abgen/render';
import { useEditorStore, itemsOnPage } from './editorStore.js';
import { useSelectionStore } from './selectionStore.js';
import { assignRect, itemRect } from './items.js';
import { regenerateTask } from './taskActions.js';
import {
  createItemOfType,
  TOOL_DEFAULTS,
  type CreateItemOptions,
  type ToolType,
} from './factories.js';

const editor = () => useEditorStore.getState();
const selection = () => useSelectionStore.getState();

/** Zwischenablage des Editors (auch seitenübergreifend, Phase 1.4). */
let clipboard: Item[] = [];

export function clipboardSize(): number {
  return clipboard.length;
}

function withSelection(
  label: string,
  recipe: (items: Item[], document: WorksheetDocument) => void,
  options?: { coalesceKey?: string },
): void {
  const { pageIndex, ids } = selection();
  if (ids.length === 0) return;
  editor().apply(
    label,
    (draft) => {
      const page = draft.pages[pageIndex];
      if (!page) return;
      const picked = page.items.filter((item) => ids.includes(item.id) && !item.locked);
      if (picked.length === 0) return;
      recipe(picked, draft);
    },
    options,
  );
}

// ---------------------------------------------------------------------------
// Felder einfügen und entfernen
// ---------------------------------------------------------------------------

export interface InsertOptions extends CreateItemOptions {
  /** Mittelpunkt des neuen Feldes (Ablegen aus der Werkzeugleiste). */
  at?: { x: number; y: number };
  /** Genaue Lage und Größe; hat Vorrang vor `at`. */
  rect?: Rect;
  /** Asset, das mit dem Feld ins Dokument kommt (Bildfeld). */
  asset?: Asset;
}

/**
 * Neues Feld einfügen (Phase 2). Ohne Angabe landet es links oben im
 * Inhaltsbereich, mit `at` mittig an dieser Stelle, mit `rect` genau dort.
 */
export function insertItem(type: ToolType, options: InsertOptions = {}): string {
  const { pageIndex } = selection();
  const size = TOOL_DEFAULTS[type].size;
  const asset = options.asset;
  const rect: Rect = options.rect
    ? { ...options.rect }
    : {
        x: options.at ? Math.max(0, round1(options.at.x - size.width / 2)) : 10,
        y: options.at ? Math.max(0, round1(options.at.y - size.height / 2)) : 10,
        width: size.width,
        height: size.height,
      };
  // Bildfelder übernehmen das Seitenverhältnis des Bildes.
  if (!options.rect && asset?.meta.widthPx && asset.meta.heightPx) {
    rect.height = round1((rect.width * asset.meta.heightPx) / asset.meta.widthPx);
  }
  const item = createItemOfType(type, rect, options);
  editor().apply('Feld einfügen', (draft) => {
    if (asset) draft.assets[asset.id] = asset;
    draft.pages[pageIndex]?.items.push(item);
  });
  selection().select([item.id]);
  // Aufgabenfelder bekommen gleich ihre Zellen (Phase 3.2).
  if (item.type === 'task') regenerateTask(item.id);
  return item.id;
}

/** Rechteckige Form – der häufigste Fall aus der Werkzeugleiste. */
export function insertShape(rect?: Rect): string {
  return insertItem('shape', rect ? { rect } : {});
}

export function deleteSelection(): void {
  const { pageIndex, ids } = selection();
  if (ids.length === 0) return;
  editor().apply('Feld löschen', (draft) => {
    const page = draft.pages[pageIndex];
    if (!page) return;
    page.items = page.items.filter((item) => !ids.includes(item.id) || item.locked);
  });
  selection().clear();
}

function cloneWithNewIds(items: readonly Item[], offset = PASTE_OFFSET): Item[] {
  return items.map((item) => {
    const copy = structuredClone(item) as Item;
    copy.id = newId();
    copy.x += offset;
    copy.y += offset;
    delete copy.groupId;
    delete copy.anchors;
    return copy;
  });
}

export function duplicateSelection(): void {
  const { pageIndex, ids } = selection();
  const items = itemsOnPage(editor().document, pageIndex).filter((item) => ids.includes(item.id));
  if (items.length === 0) return;
  const copies = cloneWithNewIds(items);
  editor().apply('Duplizieren', (draft) => {
    draft.pages[pageIndex]?.items.push(...copies);
  });
  selection().select(copies.map((item) => item.id));
}

export function copySelection(): void {
  const { pageIndex, ids } = selection();
  clipboard = itemsOnPage(editor().document, pageIndex)
    .filter((item) => ids.includes(item.id))
    .map((item) => structuredClone(item) as Item);
}

export function cutSelection(): void {
  copySelection();
  deleteSelection();
}

/** Einfügen auf der aktuellen Seite – auch wenn kopiert wurde, während eine andere Seite offen war. */
export function pasteClipboard(): void {
  if (clipboard.length === 0) return;
  const { pageIndex } = selection();
  const copies = cloneWithNewIds(clipboard);
  editor().apply('Einfügen', (draft) => {
    draft.pages[pageIndex]?.items.push(...copies);
  });
  selection().select(copies.map((item) => item.id));
}

// ---------------------------------------------------------------------------
// Verschieben, Skalieren, Drehen
// ---------------------------------------------------------------------------

export function moveSelectionBy(
  delta: { x: number; y: number },
  options?: { coalesceKey?: string; label?: string },
): void {
  withSelection(
    options?.label ?? 'Verschieben',
    (items) => {
      for (const item of items) {
        item.x = round1(item.x + delta.x);
        item.y = round1(item.y + delta.y);
      }
    },
    options?.coalesceKey ? { coalesceKey: options.coalesceKey } : undefined,
  );
}

export function setItemRect(id: string, rect: Rect, coalesceKey?: string): void {
  const { pageIndex } = selection();
  editor().apply(
    'Größe ändern',
    (draft) => {
      const item = draft.pages[pageIndex]?.items.find((candidate) => candidate.id === id);
      if (!item || item.locked) return;
      assignRect(item, {
        x: round1(rect.x),
        y: round1(rect.y),
        width: round1(rect.width),
        height: round1(rect.height),
      });
    },
    coalesceKey ? { coalesceKey } : undefined,
  );
}

/** Mehrere Felder in einem Schritt setzen – ein Ziehvorgang = ein Undo-Schritt. */
export function applyRects(
  entries: readonly { id: string; rect?: Rect; rotation?: number }[],
  label: string,
  coalesceKey?: string,
): void {
  if (entries.length === 0) return;
  const { pageIndex } = selection();
  editor().apply(
    label,
    (draft) => {
      const page = draft.pages[pageIndex];
      if (!page) return;
      for (const entry of entries) {
        const item = page.items.find((candidate) => candidate.id === entry.id);
        if (!item || item.locked) continue;
        if (entry.rect) {
          assignRect(item, {
            x: round1(entry.rect.x),
            y: round1(entry.rect.y),
            width: round1(entry.rect.width),
            height: round1(entry.rect.height),
          });
        }
        if (entry.rotation !== undefined) item.rotation = entry.rotation;
      }
    },
    coalesceKey ? { coalesceKey } : undefined,
  );
}

export function setItemRotation(id: string, rotation: number, coalesceKey?: string): void {
  const { pageIndex } = selection();
  editor().apply(
    'Drehen',
    (draft) => {
      const item = draft.pages[pageIndex]?.items.find((candidate) => candidate.id === id);
      if (!item || item.locked) return;
      item.rotation = rotation;
    },
    coalesceKey ? { coalesceKey } : undefined,
  );
}

/** Textinhalt eines Feldes setzen (Texteingabe, Phase 2.1). */
export function setItemContent(id: string, content: PMDoc): void {
  const { pageIndex, editingKey } = selection();
  editor().apply(
    'Text bearbeiten',
    (draft) => {
      const item = draft.pages[pageIndex]?.items.find((candidate) => candidate.id === id);
      if (!item || item.locked) return;
      if (item.type === 'text' || item.type === 'bubble' || item.type === 'linedText') {
        item.content = content;
      }
    },
    editingKey ? { coalesceKey: editingKey } : undefined,
  );
}

/**
 * Ein Wort in einem Textfeld ersetzen (Rechtschreibvorschlag, Phase 2).
 * Betroffen sind alle Vorkommen im Feld, auch in Tabellenzellen.
 */
export function replaceWord(itemId: string, word: string, replacement: string): void {
  const { pageIndex } = selection();
  const pattern = new RegExp(`(?<![\\p{L}\\p{M}])${escapeRegExp(word)}(?![\\p{L}\\p{M}])`, 'gu');
  editor().apply('Wort ersetzen', (draft) => {
    const item = draft.pages[pageIndex]?.items.find((candidate) => candidate.id === itemId);
    if (!item || item.locked) return;
    const walk = (node: { text?: string; content?: unknown[] }) => {
      if (typeof node.text === 'string') {
        node.text = node.text.replace(pattern, replacement);
      }
      for (const child of (node.content ?? []) as { text?: string; content?: unknown[] }[]) {
        walk(child);
      }
    };
    if (item.type === 'text' || item.type === 'bubble' || item.type === 'linedText') {
      walk(item.content as unknown as { content?: unknown[] });
    }
    if (item.type === 'table') {
      for (const row of item.cells) {
        for (const cell of row) walk(cell.content as unknown as { content?: unknown[] });
      }
    }
  });
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/** Spitze einer Sprechblase setzen (Phase 2.2). */
export function setBubbleTail(
  id: string,
  tail: { x: number; y: number },
  coalesceKey?: string,
): void {
  const { pageIndex } = selection();
  editor().apply(
    'Spitze verschieben',
    (draft) => {
      const item = draft.pages[pageIndex]?.items.find((candidate) => candidate.id === id);
      if (!item || item.locked || item.type !== 'bubble') return;
      item.tail = {
        x: Math.min(Math.max(tail.x, 0), item.width),
        y: Math.min(Math.max(tail.y, 0), item.height * 2),
      };
    },
    coalesceKey ? { coalesceKey } : undefined,
  );
}

export function setItemProperty<K extends keyof Item>(
  ids: readonly string[],
  key: K,
  value: Item[K],
  coalesceKey?: string,
): void {
  const { pageIndex } = selection();
  editor().apply(
    'Eigenschaft ändern',
    (draft) => {
      for (const item of draft.pages[pageIndex]?.items ?? []) {
        if (!ids.includes(item.id)) continue;
        if (item.locked && key !== 'locked') continue;
        (item as Record<string, unknown>)[key as string] = value;
      }
    },
    coalesceKey ? { coalesceKey } : undefined,
  );
}

export function toggleLockSelection(): void {
  const { pageIndex, ids } = selection();
  const items = itemsOnPage(editor().document, pageIndex).filter((item) => ids.includes(item.id));
  if (items.length === 0) return;
  const lock = items.some((item) => !item.locked);
  editor().apply(lock ? 'Sperren' : 'Entsperren', (draft) => {
    for (const item of draft.pages[pageIndex]?.items ?? []) {
      if (ids.includes(item.id)) item.locked = lock;
    }
  });
}

// ---------------------------------------------------------------------------
// Anordnen (Phase 1.4)
// ---------------------------------------------------------------------------

export function alignSelection(mode: AlignMode): void {
  withSelection('Ausrichten', (items) => {
    const aligned = alignItems(
      items.map((item) => ({ id: item.id, rect: itemRect(item) })),
      mode,
    );
    for (const item of items) {
      const next = aligned.find((entry) => entry.id === item.id);
      if (next) assignRect(item, next.rect);
    }
  });
}

export function distributeSelection(axis: 'x' | 'y', mode: DistributeMode = 'gaps'): void {
  withSelection('Verteilen', (items) => {
    const distributed = distributeItems(
      items.map((item) => ({ id: item.id, rect: itemRect(item) })),
      axis,
      mode,
    );
    for (const item of items) {
      const next = distributed.find((entry) => entry.id === item.id);
      if (next) assignRect(item, next.rect);
    }
  });
}

export function matchSizeSelection(mode: MatchSizeMode): void {
  const { ids } = selection();
  withSelection('Größe angleichen', (items) => {
    const matched = matchSize(
      items.map((item) => ({ id: item.id, rect: itemRect(item) })),
      mode,
      ids[0],
    );
    for (const item of items) {
      const next = matched.find((entry) => entry.id === item.id);
      if (next) assignRect(item, next.rect);
    }
  });
}

export function orderSelection(command: ZOrderCommand): void {
  const { pageIndex, ids } = selection();
  if (ids.length === 0) return;
  editor().apply('Ebene ändern', (draft) => {
    const page = draft.pages[pageIndex];
    if (!page) return;
    const order = reorder(
      page.items.map((item) => item.id),
      ids,
      command,
    );
    page.items = order.map((id) => page.items.find((item) => item.id === id)!).filter(Boolean);
  });
}

export function moveLayer(id: string, toIndex: number): void {
  const { pageIndex } = selection();
  editor().apply('Ebene verschieben', (draft) => {
    const page = draft.pages[pageIndex];
    if (!page) return;
    const order = moveInOrder(
      page.items.map((item) => item.id),
      id,
      toIndex,
    );
    page.items = order
      .map((entry) => page.items.find((item) => item.id === entry)!)
      .filter(Boolean);
  });
}

// ---------------------------------------------------------------------------
// Gruppen (flach, keine Verschachtelung)
// ---------------------------------------------------------------------------

export function groupSelection(): void {
  const { pageIndex, ids } = selection();
  if (ids.length < 2) return;
  const groupId = newId();
  editor().apply('Gruppieren', (draft) => {
    const page = draft.pages[pageIndex];
    if (!page) return;
    const members = page.items.filter((item) => ids.includes(item.id));
    if (members.length < 2) return;
    // Flache Gruppen: bestehende Gruppenzugehörigkeit wird ersetzt.
    for (const member of members) {
      if (member.groupId) {
        const old = draft.groups[member.groupId];
        if (old) {
          old.memberIds = old.memberIds.filter((entry) => entry !== member.id);
          if (old.memberIds.length < 2) delete draft.groups[member.groupId];
        }
      }
      member.groupId = groupId;
    }
    draft.groups[groupId] = { id: groupId, memberIds: members.map((member) => member.id) };
  });
}

export function ungroupSelection(): void {
  const { pageIndex, ids } = selection();
  editor().apply('Gruppierung aufheben', (draft) => {
    const page = draft.pages[pageIndex];
    if (!page) return;
    const groupIds = new Set(
      page.items
        .filter((item) => ids.includes(item.id) && item.groupId)
        .map((item) => item.groupId!),
    );
    for (const groupId of groupIds) {
      for (const item of page.items) {
        if (item.groupId === groupId) delete item.groupId;
      }
      delete draft.groups[groupId];
    }
  });
}

/** Alle Mitglieder der Gruppen, in denen die übergebenen Felder liegen. */
export function expandGroups(
  document: WorksheetDocument,
  pageIndex: number,
  ids: readonly string[],
): string[] {
  const items = itemsOnPage(document, pageIndex);
  const groupIds = new Set(
    items.filter((item) => ids.includes(item.id) && item.groupId).map((item) => item.groupId!),
  );
  const result = new Set(ids);
  for (const item of items) {
    if (item.groupId && groupIds.has(item.groupId)) result.add(item.id);
  }
  return [...result];
}

// ---------------------------------------------------------------------------
// Seiten und Layoutlinien
// ---------------------------------------------------------------------------

export function addPage(): void {
  const { document } = editor();
  const frameId = document.pages[document.pages.length - 1]?.frameId;
  editor().apply('Seite hinzufügen', (draft) => {
    draft.pages.push({
      id: newId(),
      ...(frameId ? { frameId } : {}),
      items: [],
      guides: [],
    });
  });
  selection().setPage(editor().document.pages.length - 1);
}

export function removePage(index: number): void {
  if (editor().document.pages.length <= 1) return;
  editor().apply('Seite löschen', (draft) => {
    draft.pages.splice(index, 1);
  });
  selection().setPage(Math.max(0, index - 1));
}

export function addGuide(axis: 'horizontal' | 'vertical', position: number): string {
  const { pageIndex } = selection();
  const id = newId();
  editor().apply('Layoutlinie hinzufügen', (draft) => {
    draft.pages[pageIndex]?.guides.push({ id, axis, position: round1(position), printable: false });
  });
  return id;
}

export function removeGuide(id: string): void {
  const { pageIndex } = selection();
  editor().apply('Layoutlinie löschen', (draft) => {
    const page = draft.pages[pageIndex];
    if (!page) return;
    page.guides = page.guides.filter((guide) => guide.id !== id);
    for (const item of page.items) {
      if (!item.anchors?.some((anchor) => anchor.guideId === id)) continue;
      const remaining = item.anchors.filter((anchor) => anchor.guideId !== id);
      if (remaining.length > 0) item.anchors = remaining;
      else delete item.anchors;
    }
  });
}

/** Layoutlinie verschieben; verankerte Felder gehen mit (Phase 1.4). */
export function moveGuide(id: string, position: number, coalesceKey?: string): void {
  const { pageIndex } = selection();
  editor().apply(
    'Layoutlinie verschieben',
    (draft) => {
      const page = draft.pages[pageIndex];
      const guide = page?.guides.find((entry) => entry.id === id);
      if (!page || !guide) return;
      const delta = round1(position) - guide.position;
      guide.position = round1(position);
      for (const item of page.items) {
        if (!item.anchors?.some((anchor) => anchor.guideId === id) || item.locked) continue;
        if (guide.axis === 'vertical') item.x = round1(item.x + delta);
        else item.y = round1(item.y + delta);
      }
    },
    coalesceKey ? { coalesceKey } : undefined,
  );
}

/** Auswahl an eine Layoutlinie binden oder die Bindung lösen. */
export function toggleAnchor(guideId: string): void {
  const { pageIndex, ids } = selection();
  if (ids.length === 0) return;
  editor().apply('Verankerung ändern', (draft) => {
    for (const item of draft.pages[pageIndex]?.items ?? []) {
      if (!ids.includes(item.id)) continue;
      const anchors = item.anchors ?? [];
      item.anchors = anchors.some((anchor) => anchor.guideId === guideId)
        ? anchors.filter((anchor) => anchor.guideId !== guideId)
        : [...anchors, { guideId }];
      if (item.anchors.length === 0) delete item.anchors;
    }
  });
}

/** Hülle der aktuellen Auswahl – für Anfasser und das Eigenschaften-Panel. */
export function selectionBounds(
  document: WorksheetDocument,
  pageIndex: number,
  ids: readonly string[],
): Rect | null {
  return boundingBox(
    itemsOnPage(document, pageIndex)
      .filter((item) => ids.includes(item.id))
      .map((item) => itemRect(item)),
  );
}

function round1(value: number): number {
  return Math.round(value * 10) / 10;
}
