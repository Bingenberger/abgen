import {
  newId,
  richTextToPlain,
  type Asset,
  type ImageEdit,
  type Item,
  type PMDoc,
  type WorksheetDocument,
  type Mark,
} from '@abgen/model';
import {
  alignItems,
  boundingBox,
  contentBox,
  lineatureTargets,
  snapTextToLineature,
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
import { findItem, useEditorStore, itemsOnPage } from './editorStore.js';
import { useSelectionStore } from './selectionStore.js';
import { useViewStore } from './viewStore.js';
import { baselineOffsetFor } from '../text/baseline.js';
import { assignRect, itemRect, ridersOf } from './items.js';
import { regenerateTask } from './taskActions.js';
import { withMarkEverywhere } from '../text/wholeText.js';
import {
  createItemOfType,
  defaultTaskSize,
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
  /** Eigenschaften, die nach dem Anlegen gesetzt werden (z. B. Wörter der Wortsuche). */
  patch?: Record<string, unknown>;
  /** `false`: Textfeld nicht gleich zum Schreiben öffnen (fertiger Inhalt, z. B. Textbibliothek). */
  write?: boolean;
}

/** Versatz, wenn ein neues Feld genau auf einem vorhandenen landen würde. */
const CASCADE_STEP = 5;

/** Felder, in die man nach dem Einfügen sofort schreibt. */
const WRITE_ON_INSERT: readonly ToolType[] = ['text'];

/** Frisch eingefügte Textfelder: Bleiben sie leer, verschwinden sie spurlos. */
const freshTexts = new Set<string>();

/** Mitte des sichtbaren Teils der Seite, sonst links oben im Inhaltsbereich. */
function defaultCenter(size: { width: number; height: number }): { x: number; y: number } {
  const center = useViewStore.getState().visibleCenter?.();
  if (!center) return { x: 10 + size.width / 2, y: 10 + size.height / 2 };
  // Auf ganze Millimeter, damit Lage und Maße glatte Werte zeigen.
  return {
    x: Math.round(center.x - size.width / 2) + size.width / 2,
    y: Math.round(center.y - size.height / 2) + size.height / 2,
  };
}

/** Lage im Inhaltsbereich halten und nicht deckungsgleich auf ein anderes Feld legen. */
function placeFree(rect: Rect, pageIndex: number, cascade: boolean): Rect {
  const box = contentBox(editor().document.setup, pageIndex);
  const clamp = (value: number, size: number, limit: number) =>
    round1(Math.max(0, Math.min(value, limit - size)));
  let next = {
    ...rect,
    x: clamp(rect.x, rect.width, box.width),
    y: clamp(rect.y, rect.height, box.height),
  };
  if (!cascade) return next;
  const items = itemsOnPage(editor().document, pageIndex);
  for (let step = 0; step < 20; step += 1) {
    const taken = items.some(
      (item) => Math.abs(item.x - next.x) < 1 && Math.abs(item.y - next.y) < 1,
    );
    if (!taken) break;
    next = {
      ...next,
      x: clamp(next.x + CASCADE_STEP, next.width, box.width),
      y: clamp(next.y + CASCADE_STEP, next.height, box.height),
    };
  }
  return next;
}

/**
 * Textfeld auf die Schreibzeile einer Lineatur setzen, wenn es über einer
 * liegt und „An Lineatur einrasten“ eingeschaltet ist. Ändert das Feld im Entwurf.
 */
function settleOnLineature(item: Item, document_: WorksheetDocument, pageIndex: number): void {
  const snap = useViewStore.getState().snap;
  if (!snap.enabled || !snap.lineature) return;
  if (item.type !== 'text' || item.rotation !== 0 || (item.valign && item.valign !== 'top')) {
    return;
  }
  const fit = snapTextToLineature({
    rect: itemRect(item),
    targets: lineatureTargets(itemsOnPage(document_, pageIndex), [item.id]),
    baselineOffset: baselineOffsetFor(item, document_),
  });
  if (!fit) return;
  item.y = round1(fit.y);
  item.fontSize = fit.fontSizePt;
  item.lineHeightPercent = fit.lineHeightPercent;
}

/**
 * Neues Feld einfügen (Phase 2). Ohne Angabe landet es in der Mitte des
 * sichtbaren Teils der Seite, mit `at` mittig an dieser Stelle, mit `rect`
 * genau dort. In Text und Sprechblasen schreibt man danach sofort.
 */
export function insertItem(type: ToolType, options: InsertOptions = {}): string {
  const { pageIndex } = selection();
  // Übungen haben je Art eine eigene Größe – schon beim Platzieren, sonst ragen
  // breite Übungen über den Rand des Blatts.
  const size =
    type === 'task' && options.taskKind
      ? defaultTaskSize(options.taskKind)
      : TOOL_DEFAULTS[type].size;
  const asset = options.asset;
  const height =
    !options.rect && asset?.meta.widthPx && asset.meta.heightPx
      ? // Bildfelder übernehmen das Seitenverhältnis des Bildes.
        round1((size.width * asset.meta.heightPx) / asset.meta.widthPx)
      : size.height;
  const center = options.at ?? defaultCenter({ width: size.width, height });
  const rect: Rect = options.rect
    ? { ...options.rect }
    : placeFree(
        {
          x: round1(center.x - size.width / 2),
          y: round1(center.y - height / 2),
          width: size.width,
          height,
        },
        pageIndex,
        !options.at,
      );
  const item = { ...createItemOfType(type, rect, options), ...options.patch } as Item;
  settleOnLineature(item, editor().document, pageIndex);
  editor().apply(
    'Feld einfügen',
    (draft) => {
      if (asset) draft.assets[asset.id] = asset;
      draft.pages[pageIndex]?.items.push(item);
    },
    { coalesceKey: `insert-${item.id}` },
  );
  selection().select([item.id]);
  // Aufgabenfelder bekommen gleich ihre Zellen (Phase 3.2).
  if (item.type === 'task') regenerateTask(item.id);
  if (WRITE_ON_INSERT.includes(type) && options.write !== false) {
    freshTexts.add(item.id);
    selection().startEditing(item.id);
  }
  return item.id;
}

/** Bilder ins Dokument übernehmen, ohne ein Bildfeld anzulegen (z. B. für „Bild als Lösung“). */
export function addAssets(assets: readonly Asset[]): void {
  if (assets.length === 0) return;
  editor().apply('Bild hinzufügen', (draft) => {
    for (const asset of assets) draft.assets[asset.id] = asset;
  });
}

/** Reinen Text (z. B. aus einer anderen App) als neues Textfeld einfügen. */
export function insertPlainText(text: string): string | null {
  const lines = text.replace(/\r\n?/g, '\n').slice(0, 20_000).split('\n');
  if (lines.every((line) => line.trim() === '')) return null;
  const { pageIndex } = selection();
  const box = contentBox(editor().document.setup, pageIndex);
  const width = round1(Math.min(170, box.width));
  const height = 20;
  const center = defaultCenter({ width, height });
  const rect = placeFree(
    { x: round1(center.x - width / 2), y: round1(center.y - height / 2), width, height },
    pageIndex,
    true,
  );
  const item = createItemOfType('text', rect);
  if (item.type === 'text') {
    item.content = {
      type: 'doc',
      content: lines.map((line) =>
        line
          ? { type: 'paragraph', content: [{ type: 'text', text: line }] }
          : { type: 'paragraph' },
      ),
    };
  }
  settleOnLineature(item, editor().document, pageIndex);
  editor().apply('Text einfügen', (draft) => {
    draft.pages[pageIndex]?.items.push(item);
  });
  selection().select([item.id]);
  return item.id;
}

function isEmptyText(item: Item): boolean {
  return item.type === 'text' && richTextToPlain(item.content).trim() === '';
}

/**
 * Ende der Texteingabe: Ein gerade eingefügtes Textfeld, das leer geblieben und
 * sonst unberührt ist, verschwindet samt seinem Schritt in der Historie. Felder,
 * an denen danach etwas eingestellt wurde (Lage, Rahmen, Textfluss …), bleiben.
 */
export function finishTextEditing(id: string, editingKey: string | null): void {
  if (!freshTexts.delete(id)) return;
  const found = findItem(editor().document, id);
  if (!found || found.item.locked || !isEmptyText(found.item)) return;
  editor().discardTrailing([`insert-${id}`, editingKey].filter((key): key is string => !!key));
  if (findItem(editor().document, id)) return;
  const current = selection();
  if (current.ids.includes(id)) {
    current.select(
      current.ids.filter((other) => other !== id),
      'replace',
    );
  }
}

/**
 * Beobachtet das Ende jeder Texteingabe (Escape, Klick daneben, Seitenwechsel)
 * und räumt leere Textfelder weg. Gibt die Abmeldung zurück.
 */
export function watchTextEditing(): () => void {
  return useSelectionStore.subscribe((state, previous) => {
    if (previous.editingId && previous.editingId !== state.editingId) {
      finishTextEditing(previous.editingId, previous.editingKey);
    }
  });
}

/**
 * Textfeld auf eine Lineatur setzen (beim Verschieben): Lage, Schriftgröße und
 * Zeilenabstand in einem Schritt.
 */
export function applyLineatureFit(
  id: string,
  fit: { y: number; fontSizePt: number; lineHeightPercent: number },
  coalesceKey?: string,
): void {
  const { pageIndex } = selection();
  editor().apply(
    'An Lineatur einrasten',
    (draft) => {
      const item = draft.pages[pageIndex]?.items.find((candidate) => candidate.id === id);
      if (!item || item.locked || item.type !== 'text') return;
      item.y = round1(fit.y);
      if (item.fontSize !== fit.fontSizePt) item.fontSize = fit.fontSizePt;
      if (item.lineHeightPercent !== fit.lineHeightPercent) {
        item.lineHeightPercent = fit.lineHeightPercent;
      }
    },
    coalesceKey ? { coalesceKey } : undefined,
  );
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
    (items, draft) => {
      // Textfelder auf einer bewegten Lineatur fahren mit.
      const page = draft.pages[selection().pageIndex];
      const riders = page
        ? ridersOf(
            page.items,
            items.map((item) => item.id),
          )
        : [];
      const moved = [...items, ...(page?.items.filter((item) => riders.includes(item.id)) ?? [])];
      for (const item of moved) {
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

/**
 * Bearbeitetes Bild übernehmen: neues Bild, Höhe nach dem neuen Seitenverhältnis
 * (Breite und Lage bleiben), Zuschnitt und Spiegeln stecken jetzt im Bild – ein
 * Rückgängig-Schritt.
 */
export function applyImageEdit(
  id: string,
  asset: Asset,
  size: { width: number; height: number },
  edit: ImageEdit,
): void {
  editor().apply('Bild bearbeiten', (draft) => {
    const found = findItem(draft, id);
    if (!found || found.item.type !== 'image' || found.item.locked) return;
    const item = found.item;
    draft.assets[asset.id] = asset;
    item.assetId = asset.id;
    item.height = round1(Math.max(1, (item.width * size.height) / Math.max(1, size.width)));
    item.crop = { top: 0, right: 0, bottom: 0, left: 0 };
    item.flip = { horizontal: false, vertical: false };
    item.edit = edit;
  });
}

/** Mehrere Felder in einem Schritt setzen – ein Ziehvorgang = ein Undo-Schritt. */
/** Höhe eines Feldes anpassen, ohne Schritt in der Historie („Höhe folgt dem Inhalt“). */
export function setDerivedHeight(id: string, height: number): void {
  editor().applyDerived((draft) => {
    for (const page of draft.pages) {
      const item = page.items.find((candidate) => candidate.id === id);
      if (item && !item.locked) item.height = round1(height);
    }
  });
}

export function applyRects(
  entries: readonly { id: string; rect?: Rect; rotation?: number; patch?: Partial<Item> }[],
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
        // Mitwachsender Inhalt (Ecke ziehen, „Größe“): Kästchen, Schrift, contentScale.
        if (entry.patch) Object.assign(item, entry.patch);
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
      if (item.type === 'text' || item.type === 'bubble') {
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
/** Wort in einem Feld ersetzen – auf welcher Seite es auch liegt (Prüfen im ganzen Blatt). */
export function replaceWord(itemId: string, word: string, replacement: string): void {
  const pattern = new RegExp(`(?<![\\p{L}\\p{M}])${escapeRegExp(word)}(?![\\p{L}\\p{M}])`, 'gu');
  editor().apply('Wort ersetzen', (draft) => {
    const item = draft.pages
      .flatMap((page) => page.items)
      .find((candidate) => candidate.id === itemId);
    if (!item || item.locked) return;
    const walk = (node: { text?: string; content?: unknown[] }) => {
      if (typeof node.text === 'string') {
        node.text = node.text.replace(pattern, replacement);
      }
      for (const child of (node.content ?? []) as { text?: string; content?: unknown[] }[]) {
        walk(child);
      }
    };
    if (item.type === 'text' || item.type === 'bubble') {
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

// Rückgängig/Wiederholen kann Seiten entfernen: Die aktuelle Seite muss es
// danach noch geben (sonst zeigt die Oberfläche „Seite 2 / 1“).
useEditorStore.subscribe((state, previous) => {
  if (state.document.pages.length === previous.document.pages.length) return;
  const count = state.document.pages.length;
  if (useSelectionStore.getState().pageIndex >= count)
    useSelectionStore.getState().setPage(Math.max(0, count - 1));
});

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

/** Auszeichnung (fett, kursiv, Farbe …) für den ganzen Text der Felder setzen oder entfernen. */
export function setWholeTextMark(ids: readonly string[], mark: Mark, on: boolean): void {
  editor().apply('Text auszeichnen', (draft) => {
    for (const page of draft.pages)
      for (const item of page.items) {
        if (!ids.includes(item.id) || item.locked) continue;
        if (item.type === 'text' || item.type === 'bubble')
          item.content = withMarkEverywhere(item.content, mark, on) as typeof item.content;
      }
  });
}
