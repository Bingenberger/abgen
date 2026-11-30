import { create } from 'zustand';
import type { Asset } from '@abgen/model';
import { insertItem } from './actions.js';
import { useSelectionStore } from './selectionStore.js';
import { useViewStore } from './viewStore.js';

/** Bildformate, die der Server annimmt (wie im Dialog „Bild einfügen“). */
export const IMAGE_TYPES = ['image/png', 'image/jpeg', 'image/svg+xml', 'image/webp'] as const;

/** Versatz zwischen mehreren gleichzeitig eingefügten Bildern (mm). */
export const IMAGE_STEP_MM = 8;

type Point = { x: number; y: number };

/** Bilddateien aus einer Auswahl, die hineingezogen oder eingefügt wurde. */
export function imageFiles(files: Iterable<File>): File[] {
  return [...files].filter((file) => (IMAGE_TYPES as readonly string[]).includes(file.type));
}

interface ImageImportState {
  /** Vorgemerkte Bilder: Der Dialog „Bild einfügen“ fragt ihre Lizenz ab. */
  files: File[];
  /** Ablegestelle in Feldkoordinaten; ohne Angabe die sichtbare Mitte. */
  at: Point | null;
  /** Bilder vormerken; `false`, wenn keine Bilddatei dabei ist. */
  request(files: Iterable<File>, at?: Point): boolean;
  clear(): void;
}

/** Hineingezogene oder eingefügte Bilder, bis ihre Lizenzangaben bestätigt sind. */
export const useImageImportStore = create<ImageImportState>((set) => ({
  files: [],
  at: null,
  request: (files, at) => {
    const images = imageFiles(files);
    if (images.length === 0) return false;
    set({ files: images, at: at ?? null });
    return true;
  },
  clear: () => set({ files: [], at: null }),
}));

/**
 * Hochgeladene Bilder auf die Seite setzen: das erste mittig an die
 * Ablegestelle (sonst in die sichtbare Mitte), weitere jeweils versetzt.
 * Danach sind alle neuen Bilder ausgewählt.
 */
export function insertUploadedImages(assets: readonly Asset[], at?: Point | null): string[] {
  const start = at ?? useViewStore.getState().visibleCenter?.() ?? null;
  const ids = assets.map((asset, index) =>
    insertItem('image', {
      assetId: asset.id,
      asset,
      ...(start
        ? { at: { x: start.x + index * IMAGE_STEP_MM, y: start.y + index * IMAGE_STEP_MM } }
        : {}),
    }),
  );
  useSelectionStore.getState().select(ids);
  return ids;
}
