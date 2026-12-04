/**
 * Bildersuche der HTML-Fassung: Der Browser fragt ARASAAC und BildWort direkt (beide
 * erlauben das ausdrücklich per CORS). Ohne `User-Agent`, ohne Cookies, ohne Referrer.
 * Die Schulgalerie gibt es hier nicht.
 */
import {
  fetchImage,
  importLicense,
  searchImages,
  SourceError,
  trustedImageUrl,
  type SourceConfig,
} from '@abgen/images';
import type { License } from '@abgen/model';
import type { FirstImage, FoundImage, ImageSearchResult, ImageSource } from '../types.js';

/** Gleichzeitige Anfragen bei „erstes Bild je Wort“ (wie im Server). */
const FIRST_PARALLEL = 4;
const FIRST_SOURCES = ['bildwort', 'arasaac'] as const;

const NO_GALLERY = 'Die Schulgalerie gibt es in der HTML-Fassung nicht.';

export function browserImageSearch(fetchImpl?: typeof fetch) {
  const config: SourceConfig = {
    galleryOrigin: '',
    fetch: (input, init) =>
      (fetchImpl ?? fetch)(input, {
        ...init,
        mode: 'cors',
        credentials: 'omit',
        referrerPolicy: 'no-referrer',
      }),
  };

  const search = async (
    source: ImageSource,
    query: string,
    page = 1,
  ): Promise<ImageSearchResult> => {
    if (source === 'galerie') throw new SourceError(NO_GALLERY, 404);
    const found = await searchImages(source, query, page, config);
    return {
      page: found.page,
      more: found.more,
      items: found.items.map(({ license: _license, ...item }) => item),
    };
  };

  return {
    search,

    /** Vorschaubilder lädt der Browser direkt – nur von den festen Adressen der Sammlung. */
    previewUrl: (source: ImageSource, url: string) =>
      trustedImageUrl(source, url, config) ? url : '',

    async download(
      source: ImageSource,
      item: FoundImage,
    ): Promise<{ data: Uint8Array; mime: string; license: License }> {
      if (source === 'galerie') throw new SourceError(NO_GALLERY, 404);
      if (!trustedImageUrl(source, item.full, config)) {
        throw new SourceError('Diese Bildadresse gehört nicht zur Sammlung.', 400);
      }
      const image = await fetchImage(item.full, config);
      return { ...image, license: importLicense(source, item.id, '') };
    },

    async firstImages(words: readonly string[]): Promise<FirstImage[]> {
      const lookup = async (word: string): Promise<FirstImage> => {
        for (const source of FIRST_SOURCES) {
          try {
            const image = (await search(source, word, 1)).items[0];
            if (image) return { word, source, image };
          } catch {
            // nächste Quelle
          }
        }
        return { word, source: null, image: null };
      };
      const items: FirstImage[] = new Array<FirstImage>(words.length);
      let next = 0;
      const worker = async () => {
        while (next < words.length) {
          const index = next++;
          items[index] = await lookup(words[index]!);
        }
      };
      await Promise.all(Array.from({ length: Math.min(FIRST_PARALLEL, words.length) }, worker));
      return items;
    },
  };
}
