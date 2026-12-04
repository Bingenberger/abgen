import {
  emptyRichText,
  newId,
  richTextToPlain,
  type FrameBlock,
  type FrameRow,
  type PageFrame,
  type PageSetup,
  type PlaceValueColors,
  type WorksheetDocument,
} from '@abgen/model';
import { useEditorStore } from './editorStore.js';
import { useSelectionStore } from './selectionStore.js';

const editor = () => useEditorStore.getState();
const selection = () => useSelectionStore.getState();

// ---------------------------------------------------------------------------
// Seiteneinrichtung (Phase 2.10)
// ---------------------------------------------------------------------------

export function setPageSetup(patch: Partial<PageSetup>, coalesceKey?: string): void {
  editor().apply(
    'Seiteneinrichtung ändern',
    (draft) => {
      Object.assign(draft.setup, patch);
    },
    coalesceKey ? { coalesceKey } : undefined,
  );
}

export const DEFAULT_PLACE_VALUE_COLORS: PlaceValueColors = {
  ones: '#1f5fbf',
  tens: '#c0392b',
  hundreds: '#2b9e63',
  thousands: '#8e44ad',
};

// ---------------------------------------------------------------------------
// Seitenrahmen (Phase 2.9)
// ---------------------------------------------------------------------------

export function defaultBlock(kind: FrameBlock['kind']): FrameBlock {
  switch (kind) {
    case 'name':
      return { kind: 'name', label: 'Name:' };
    case 'date':
      return { kind: 'date', label: 'Datum:' };
    case 'class':
      return { kind: 'class', label: 'Klasse:' };
    case 'pageNumber':
      return { kind: 'pageNumber', format: 'n/m' };
    case 'title':
      return { kind: 'title' };
    case 'text':
      return { kind: 'text', content: emptyRichText('Freitext') };
    case 'image':
      return { kind: 'image', assetId: '' };
    case 'selfAssessment':
      return { kind: 'selfAssessment', style: 'smileys', levels: 3 };
  }
}

export const FRAME_BLOCK_LABEL: Record<FrameBlock['kind'], string> = {
  name: 'Name',
  date: 'Datum',
  class: 'Klasse',
  pageNumber: 'Seitenzahl',
  title: 'Titel',
  text: 'Freitext',
  image: 'Bild',
  selfAssessment: 'Selbsteinschätzung',
};

/** Neuen Seitenrahmen anlegen und der aktuellen Seite zuweisen. */
export function createFrame(name = 'Neuer Rahmen'): string {
  const id = newId();
  const { pageIndex } = selection();
  editor().apply('Seitenrahmen anlegen', (draft) => {
    const frame: PageFrame = {
      id,
      name,
      header: [{ blocks: [defaultBlock('name'), defaultBlock('date')] }],
      footer: [],
      taskBlocks: 1,
      pointsColumn: { enabled: false, sumInFooter: false },
      lines: [],
      font: { family: 'andika' },
      fontSize: 11,
    };
    draft.frames[id] = frame;
    const page = draft.pages[pageIndex];
    if (page) page.frameId = id;
  });
  return id;
}

export function updateFrame(id: string, patch: Partial<PageFrame>): void {
  editor().apply('Seitenrahmen ändern', (draft) => {
    const frame = draft.frames[id];
    if (frame) Object.assign(frame, patch);
  });
}

export function deleteFrame(id: string): void {
  editor().apply('Seitenrahmen löschen', (draft) => {
    delete draft.frames[id];
    for (const page of draft.pages) {
      if (page.frameId === id) delete page.frameId;
    }
  });
}

/** Rahmen einer Seite oder allen Seiten zuweisen (Phase 2.9). */
export function assignFrame(frameId: string | null, scope: 'page' | 'all' = 'page'): void {
  const { pageIndex } = selection();
  editor().apply('Seitenrahmen zuweisen', (draft) => {
    const pages = scope === 'all' ? draft.pages : [draft.pages[pageIndex]];
    for (const page of pages) {
      if (!page) continue;
      if (frameId) page.frameId = frameId;
      else delete page.frameId;
    }
  });
}

export function setFrameRows(id: string, area: 'header' | 'footer', rows: FrameRow[]): void {
  editor().apply('Rahmenzeilen ändern', (draft) => {
    const frame = draft.frames[id];
    if (frame) frame[area] = rows;
  });
}

export function addFrameBlock(
  id: string,
  area: 'header' | 'footer',
  rowIndex: number,
  kind: FrameBlock['kind'],
): void {
  editor().apply('Baustein hinzufügen', (draft) => {
    const frame = draft.frames[id];
    if (!frame) return;
    while (frame[area].length <= rowIndex) frame[area].push({ blocks: [] });
    frame[area][rowIndex]!.blocks.push(defaultBlock(kind));
  });
}

export function removeFrameBlock(
  id: string,
  area: 'header' | 'footer',
  rowIndex: number,
  blockIndex: number,
): void {
  editor().apply('Baustein entfernen', (draft) => {
    const frame = draft.frames[id];
    const row = frame?.[area][rowIndex];
    if (!row) return;
    row.blocks.splice(blockIndex, 1);
    if (row.blocks.length === 0) frame![area].splice(rowIndex, 1);
  });
}

export function setFrameBlockLabel(
  id: string,
  area: 'header' | 'footer',
  rowIndex: number,
  blockIndex: number,
  label: string,
): void {
  editor().apply(
    'Beschriftung ändern',
    (draft) => {
      const block = draft.frames[id]?.[area][rowIndex]?.blocks[blockIndex];
      if (!block) return;
      if (block.kind === 'name' || block.kind === 'date' || block.kind === 'class') {
        block.label = label;
      } else if (block.kind === 'text') {
        block.content = emptyRichText(label);
      }
    },
    { coalesceKey: `frame-label-${id}-${area}-${rowIndex}-${blockIndex}` },
  );
}

/** Art und Stufenzahl einer Selbsteinschätzung ändern. */
export function setFrameBlock(
  id: string,
  area: 'header' | 'footer',
  rowIndex: number,
  blockIndex: number,
  patch: { style?: 'smileys' | 'stars' | 'traffic'; levels?: number },
): void {
  editor().apply('Selbsteinschätzung ändern', (draft) => {
    const block = draft.frames[id]?.[area][rowIndex]?.blocks[blockIndex];
    if (block?.kind !== 'selfAssessment') return;
    if (patch.style) block.style = patch.style;
    if (patch.levels !== undefined)
      block.levels = Math.min(5, Math.max(2, Math.round(patch.levels)));
  });
}

export function frameBlockLabel(block: FrameBlock): string {
  if (block.kind === 'name' || block.kind === 'date' || block.kind === 'class') return block.label;
  if (block.kind === 'text') return richTextToPlain(block.content);
  return '';
}

// ---------------------------------------------------------------------------
// Hinweise für Lehrkräfte (Phase 2.11)
// ---------------------------------------------------------------------------

/** Hinweis zur Seite setzen; er wird nie gedruckt (Anhang A.3). */
export function setTeacherNote(pageIndex: number, text: string): void {
  editor().apply(
    'Hinweis ändern',
    (draft) => {
      const page = draft.pages[pageIndex];
      if (!page) return;
      if (text.trim() === '') delete page.teacherNote;
      else page.teacherNote = toRichText(text);
    },
    { coalesceKey: `note-${pageIndex}` },
  );
}

function toRichText(text: string) {
  return {
    type: 'doc' as const,
    content: text.split('\n').map((line) => ({
      type: 'paragraph' as const,
      ...(line ? { content: [{ type: 'text' as const, text: line }] } : {}),
    })),
  };
}

export function teacherNoteText(pageIndex: number): string {
  const page = useEditorStore.getState().document.pages[pageIndex];
  return page?.teacherNote ? richTextToPlain(page.teacherNote) : '';
}

// ---------------------------------------------------------------------------
// Vorlage in ein bestehendes Blatt einfügen (neue Oberfläche)
// ---------------------------------------------------------------------------

/** Seiten mit neuen Kennungen kopieren; Verweise (Gruppe, Textfluss, Layoutlinien, verknüpfte Felder) werden mitgeführt. */
function clonePages(
  pages: readonly WorksheetDocument['pages'][number][],
  groups: WorksheetDocument['groups'],
): { pages: WorksheetDocument['pages']; groups: WorksheetDocument['groups'] } {
  const itemIds = new Map<string, string>();
  const guideIds = new Map<string, string>();
  const groupIds = new Map<string, string>();
  for (const page of pages) {
    for (const item of page.items) {
      itemIds.set(item.id, newId());
      if (item.groupId && !groupIds.has(item.groupId)) groupIds.set(item.groupId, newId());
    }
    for (const guide of page.guides) guideIds.set(guide.id, newId());
  }

  const copies = pages.map((page) => ({
    ...structuredClone(page),
    id: newId(),
    guides: page.guides.map((guide) => ({ ...guide, id: guideIds.get(guide.id)! })),
    items: page.items.map((item) => {
      const copy = structuredClone(item);
      copy.id = itemIds.get(item.id)!;
      if (copy.groupId) {
        const groupId = groupIds.get(copy.groupId);
        if (groupId) copy.groupId = groupId;
        else delete copy.groupId;
      }
      if (copy.anchors)
        copy.anchors = copy.anchors
          .filter((anchor) => guideIds.has(anchor.guideId))
          .map((anchor) => ({ guideId: guideIds.get(anchor.guideId)! }));
      // Textfluss zeigt auf ein kopiertes Feld: auf dessen neue Kennung umbiegen.
      if ('flowTo' in copy && copy.flowTo) {
        const target = itemIds.get(copy.flowTo);
        if (target) copy.flowTo = target;
        else delete copy.flowTo;
      }
      if ('linkedItemIds' in copy)
        copy.linkedItemIds = copy.linkedItemIds
          .filter((id) => itemIds.has(id))
          .map((id) => itemIds.get(id)!);
      return copy;
    }),
  }));

  const newGroups: WorksheetDocument['groups'] = {};
  for (const [id, groupId] of groupIds) {
    const group = groups[id];
    if (!group) continue;
    newGroups[groupId] = {
      ...structuredClone(group),
      id: groupId,
      memberIds: group.memberIds
        .filter((member) => itemIds.has(member))
        .map((member) => itemIds.get(member)!),
    };
  }
  return { pages: copies, groups: newGroups };
}

/**
 * Seiten einer Vorlage hinter `afterPageIndex` einfügen: neue Kennungen für
 * Seiten, Felder, Gruppen und Layoutlinien (Verweise werden mitgeführt);
 * fehlende Bilder und Rahmen kommen aus der Vorlage. Ein Rückgängig-Schritt.
 */
export function insertTemplatePages(template: WorksheetDocument, afterPageIndex: number): void {
  const { pages, groups } = clonePages(template.pages, template.groups);
  editor().apply('Vorlage einfügen', (draft) => {
    draft.pages.splice(afterPageIndex + 1, 0, ...pages);
    Object.assign(draft.groups, groups);
    for (const [id, asset] of Object.entries(template.assets))
      if (!draft.assets[id]) draft.assets[id] = structuredClone(asset);
    for (const [id, frame] of Object.entries(template.frames))
      if (!draft.frames[id]) draft.frames[id] = structuredClone(frame);
  });
  selection().setPage(afterPageIndex + 1);
}

/** Seite direkt dahinter kopieren (neue Kennungen); danach steht man auf der Kopie. */
export function duplicatePage(index: number): void {
  const document = editor().document;
  const page = document.pages[index];
  if (!page) return;
  const { pages, groups } = clonePages([page], document.groups);
  editor().apply('Seite duplizieren', (draft) => {
    draft.pages.splice(index + 1, 0, ...pages);
    Object.assign(draft.groups, groups);
  });
  selection().setPage(index + 1);
}

/** Seite an eine andere Stelle schieben; die Ansicht folgt ihr. */
export function movePage(from: number, to: number): void {
  const count = editor().document.pages.length;
  if (from === to || from < 0 || to < 0 || from >= count || to >= count) return;
  editor().apply('Seite verschieben', (draft) => {
    const [page] = draft.pages.splice(from, 1);
    if (page) draft.pages.splice(to, 0, page);
  });
  selection().setPage(to);
}

/** Zuletzt benutzter Rahmen, damit „Kopfzeile an“ ihn zurückbringt (nur in dieser Sitzung). */
let lastFrameId: string | null = null;

/** Hat irgendeine Seite eine Kopfzeile (einen Seitenrahmen)? */
export function headerEnabled(document: WorksheetDocument): boolean {
  return document.pages.some((page) => !!page.frameId);
}

/** Kopfzeile „Name / Datum“ auf allen Seiten aus- oder einschalten. */
export function setHeaderEnabled(on: boolean): void {
  const document = editor().document;
  if (!on) {
    lastFrameId = document.pages.find((page) => page.frameId)?.frameId ?? lastFrameId;
    editor().apply('Kopfzeile aus', (draft) => {
      for (const page of draft.pages) delete page.frameId;
    });
    return;
  }
  const known = lastFrameId && document.frames[lastFrameId] ? lastFrameId : null;
  const existing = known ?? Object.keys(document.frames)[0] ?? null;
  const frameId = existing ?? newId();
  editor().apply('Kopfzeile an', (draft) => {
    if (!existing) draft.frames[frameId] = standardFrame(frameId);
    for (const page of draft.pages) page.frameId = frameId;
  });
}

function standardFrame(id: string): PageFrame {
  return {
    id,
    name: 'Standard',
    header: [{ blocks: [defaultBlock('name'), defaultBlock('date')] }],
    footer: [],
    taskBlocks: 1,
    pointsColumn: { enabled: false, sumInFooter: false },
    lines: [],
    font: { family: 'andika' },
    fontSize: 11,
  };
}
