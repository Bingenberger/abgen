import { beforeEach, describe, expect, it } from 'vitest';
import { createDocument, type Asset, type ImageItem } from '@abgen/model';
import { useEditorStore, itemsOnPage } from './editorStore.js';
import { useSelectionStore } from './selectionStore.js';
import { applyImageEdit } from './actions.js';

const asset = (id: string): Asset => ({
  id,
  kind: 'image',
  mime: 'image/png',
  hash: id.padEnd(64, '0'),
  meta: { name: id, tags: [] },
  license: { spdx: 'CC0-1.0', attributionRequired: false },
});

const image = (overrides: Partial<ImageItem> = {}): ImageItem => ({
  id: 'bild',
  type: 'image',
  x: 10,
  y: 20,
  width: 40,
  height: 40,
  rotation: 0,
  locked: false,
  assetId: 'a-1',
  crop: { top: 0.1, right: 0, bottom: 0, left: 0.2 },
  flip: { horizontal: true, vertical: false },
  whiteToTransparent: false,
  opacity: 1,
  style: 'color',
  ...overrides,
});

const current = () =>
  itemsOnPage(useEditorStore.getState().document, 0).find(
    (item) => item.id === 'bild',
  ) as ImageItem;

function load(item: ImageItem) {
  const document = createDocument({ seed: 1, now: new Date(0) });
  document.assets['a-1'] = asset('a-1');
  document.pages[0]!.items.push(item);
  useEditorStore.getState().load(document);
  useSelectionStore.getState().setPage(0);
}

const edit = { sourceAssetId: 'a-1', steps: [{ type: 'flip' as const }], effects: { scan: 50 } };

describe('Bearbeitetes Bild übernehmen', () => {
  beforeEach(() => load(image()));

  it('tauscht das Bild, passt die Höhe an und merkt sich die Bearbeitung', () => {
    applyImageEdit('bild', asset('a-2'), { width: 400, height: 200 }, edit);
    const item = current();
    expect(item.assetId).toBe('a-2');
    expect(useEditorStore.getState().document.assets['a-2']).toBeDefined();
    expect([item.x, item.y, item.width, item.height]).toEqual([10, 20, 40, 20]);
    expect(item.crop).toEqual({ top: 0, right: 0, bottom: 0, left: 0 });
    expect(item.flip).toEqual({ horizontal: false, vertical: false });
    expect(item.edit).toEqual(edit);
  });

  it('ist ein einziger Rückgängig-Schritt', () => {
    applyImageEdit('bild', asset('a-2'), { width: 400, height: 200 }, edit);
    useEditorStore.getState().undo();
    expect(current()).toEqual(image());
  });

  it('lässt ein gesperrtes Bild unverändert', () => {
    load(image({ locked: true }));
    applyImageEdit('bild', asset('a-2'), { width: 400, height: 200 }, edit);
    expect(current().assetId).toBe('a-1');
  });
});
