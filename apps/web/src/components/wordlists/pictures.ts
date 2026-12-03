import type { Asset } from '@abgen/model';
import { assetUrl, importImage, previewUrl } from '../../api/assets.js';
import { fetchFirstImages } from '../../api/wordlists.js';
import { insertItem } from '../../state/actions.js';
import { useSelectionStore } from '../../state/selectionStore.js';
import { useViewStore } from '../../state/viewStore.js';
import { useWordListStore, type PictureChoice } from './wordListState.js';

/**
 * Bilder der Werkstatt: erst Treffer holen (Vorschau über den eigenen Server), erst beim
 * Einfügen ins Bildlager übernehmen. Jede Übernahme wird gemerkt.
 */

/** Für Wörter ohne Eintrag den ersten Treffer holen; gemerkte Treffer bleiben. */
export async function fetchMissingPictures(words: readonly string[]): Promise<void> {
  const { pictures, setPicture } = useWordListStore.getState();
  const missing = words.filter((word) => !(word in pictures));
  if (!missing.length) return;
  for (const item of await fetchFirstImages(missing)) {
    setPicture(
      item.word,
      item.source && item.image ? { source: item.source, image: item.image } : null,
    );
  }
}

/** Vorschau eines gewählten Bildes. */
export function pictureUrl(choice: PictureChoice): string | undefined {
  if (choice.asset) return assetUrl(choice.asset);
  return choice.image ? previewUrl(choice.source, choice.image.thumb) : undefined;
}

/** Bild eines Wortes im Bildlager (übernimmt es beim ersten Mal); ohne Bild `null`. */
export async function pictureAsset(word: string): Promise<Asset | null> {
  const choice = useWordListStore.getState().pictures[word];
  if (!choice) return null;
  if (choice.asset) return choice.asset;
  if (!choice.image) return null;
  const asset = await importImage(choice.source, choice.image);
  useWordListStore.getState().setPicture(word, { ...choice, asset });
  return asset;
}

/** Bilder für alle Wörter holen und übernehmen; Wörter ohne Bild fehlen im Ergebnis. */
export async function pictureAssets(words: readonly string[]): Promise<Record<string, Asset>> {
  await fetchMissingPictures(words);
  const out: Record<string, Asset> = {};
  for (const word of words) {
    const asset = await pictureAsset(word).catch(() => null);
    if (asset) out[word] = asset;
  }
  return out;
}

/** Breite eines Bildes beim Einfügen mehrerer Bilder (mm) und Abstand im Raster. */
const GRID_WIDTH = 30;
const GRID_STEP = 36;
const GRID_COLUMNS = 5;

/**
 * Bilder als Raster auf die Seite setzen (fünf je Reihe, 30 mm breit), mittig um die
 * sichtbare Mitte. Danach sind alle neuen Bilder ausgewählt.
 */
export function insertPictureGrid(assets: readonly Asset[]): string[] {
  const center = useViewStore.getState().visibleCenter?.() ?? { x: 105, y: 148 };
  const columns = Math.min(GRID_COLUMNS, assets.length);
  const left = center.x - (columns * GRID_STEP - (GRID_STEP - GRID_WIDTH)) / 2;
  const rows = Math.ceil(assets.length / GRID_COLUMNS);
  const top = center.y - (rows * GRID_STEP) / 2;
  const ids = assets.map((asset, index) => {
    const ratio =
      asset.meta.widthPx && asset.meta.heightPx ? asset.meta.heightPx / asset.meta.widthPx : 1;
    return insertItem('image', {
      assetId: asset.id,
      asset,
      rect: {
        x: Math.round((left + (index % GRID_COLUMNS) * GRID_STEP) * 10) / 10,
        y: Math.round((top + Math.floor(index / GRID_COLUMNS) * GRID_STEP) * 10) / 10,
        width: GRID_WIDTH,
        height: Math.round(GRID_WIDTH * ratio * 10) / 10,
      },
    });
  });
  useSelectionStore.getState().select(ids);
  return ids;
}
