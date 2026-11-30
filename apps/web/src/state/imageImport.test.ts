import { beforeEach, describe, expect, it } from 'vitest';
import { createDocument, type Asset } from '@abgen/model';
import { useEditorStore, itemsOnPage } from './editorStore.js';
import { useSelectionStore } from './selectionStore.js';
import { useViewStore } from './viewStore.js';
import {
  imageFiles,
  insertUploadedImages,
  useImageImportStore,
  IMAGE_STEP_MM,
} from './imageImport.js';

const file = (name: string, type: string) => new File(['x'], name, { type });

function asset(id: string, widthPx = 200, heightPx = 100): Asset {
  return {
    id,
    kind: 'image',
    hash: `hash-${id}`,
    mime: 'image/png',
    name: id,
    license: { spdx: 'own', attributionRequired: false, author: 'Test' },
    meta: { widthPx, heightPx },
  } as unknown as Asset;
}

const items = () => itemsOnPage(useEditorStore.getState().document, 0);

beforeEach(() => {
  useEditorStore.getState().load(createDocument({ seed: 1, now: new Date(0) }));
  useSelectionStore.getState().setPage(0);
  useViewStore.setState({ visibleCenter: null });
  useImageImportStore.getState().clear();
});

describe('Bilddateien erkennen', () => {
  it('nimmt PNG, JPG, SVG und WebP, sonst nichts', () => {
    const picked = imageFiles([
      file('a.png', 'image/png'),
      file('b.jpg', 'image/jpeg'),
      file('c.svg', 'image/svg+xml'),
      file('d.webp', 'image/webp'),
      file('e.gif', 'image/gif'),
      file('f.pdf', 'application/pdf'),
    ]);
    expect(picked.map((entry) => entry.name)).toEqual(['a.png', 'b.jpg', 'c.svg', 'd.webp']);
  });
});

describe('Bilder zum Einfügen vormerken', () => {
  it('merkt Bilddateien mit Ablegestelle vor', () => {
    const accepted = useImageImportStore
      .getState()
      .request([file('a.png', 'image/png'), file('x.txt', 'text/plain')], { x: 40, y: 60 });
    expect(accepted).toBe(true);
    const state = useImageImportStore.getState();
    expect(state.files.map((entry) => entry.name)).toEqual(['a.png']);
    expect(state.at).toEqual({ x: 40, y: 60 });
  });

  it('übergeht eine Auswahl ohne Bilder', () => {
    expect(useImageImportStore.getState().request([file('x.txt', 'text/plain')])).toBe(false);
    expect(useImageImportStore.getState().files).toEqual([]);
  });
});

describe('Hochgeladene Bilder einfügen', () => {
  it('setzt das erste Bild mittig an die Ablegestelle, weitere versetzt', () => {
    insertUploadedImages([asset('a1'), asset('a2')], { x: 60, y: 80 });
    const [first, second] = items();
    expect(first!.type).toBe('image');
    expect(first!.x + first!.width / 2).toBeCloseTo(60, 0);
    expect(first!.y + first!.height / 2).toBeCloseTo(80, 0);
    expect(second!.x - first!.x).toBeCloseTo(IMAGE_STEP_MM, 1);
    expect(second!.y - first!.y).toBeCloseTo(IMAGE_STEP_MM, 1);
    // Seitenverhältnis des Bildes (2 : 1).
    expect(first!.width / first!.height).toBeCloseTo(2, 1);
    expect(useSelectionStore.getState().ids).toEqual([first!.id, second!.id]);
  });

  it('nimmt ohne Ablegestelle die sichtbare Mitte', () => {
    useViewStore.setState({ visibleCenter: () => ({ x: 90, y: 140 }) });
    insertUploadedImages([asset('a1')]);
    const [first] = items();
    expect(first!.x + first!.width / 2).toBeCloseTo(90, 0);
  });
});
