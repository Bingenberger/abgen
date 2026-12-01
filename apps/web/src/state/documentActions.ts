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
      return { kind: 'selfAssessment', style: 'smileys' };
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

/**
 * Seiten einer Vorlage hinter `afterPageIndex` einfügen: neue Kennungen für
 * Seiten, Felder, Gruppen und Layoutlinien (Verweise werden mitgeführt);
 * fehlende Bilder und Rahmen kommen aus der Vorlage. Ein Rückgängig-Schritt.
 */
export function insertTemplatePages(template: WorksheetDocument, afterPageIndex: number): void {
  const itemIds = new Map<string, string>();
  const guideIds = new Map<string, string>();
  const groupIds = new Map<string, string>();
  for (const page of template.pages) {
    for (const item of page.items) itemIds.set(item.id, newId());
    for (const guide of page.guides) guideIds.set(guide.id, newId());
  }
  for (const id of Object.keys(template.groups)) groupIds.set(id, newId());

  const pages = template.pages.map((page) => ({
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
      // Textfluss zeigt auf ein Feld der Vorlage: auf dessen neue Kennung umbiegen.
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

  editor().apply('Vorlage einfügen', (draft) => {
    draft.pages.splice(afterPageIndex + 1, 0, ...pages);
    for (const [id, group] of Object.entries(template.groups)) {
      const groupId = groupIds.get(id)!;
      draft.groups[groupId] = {
        ...structuredClone(group),
        id: groupId,
        memberIds: group.memberIds
          .filter((member) => itemIds.has(member))
          .map((member) => itemIds.get(member)!),
      };
    }
    for (const [id, asset] of Object.entries(template.assets))
      if (!draft.assets[id]) draft.assets[id] = structuredClone(asset);
    for (const [id, frame] of Object.entries(template.frames))
      if (!draft.frames[id]) draft.frames[id] = structuredClone(frame);
  });
  selection().setPage(afterPageIndex + 1);
}
