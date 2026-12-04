/**
 * Bildlager der HTML-Fassung: Bilddateien in der Browser-Datenbank, Schlüssel ist wie im
 * Server der SHA-256. Angezeigt werden sie über Objekt-URLs, die beim Öffnen eines Blattes
 * bereitgelegt werden (`ensureUrls`), damit `assetUrl` wie im Server sofort antwortet.
 */
import { imageSize, isSupportedImage, svgIsSafe } from '@abgen/images';
import { newId, type Asset, type License } from '@abgen/model';
import type { Backend, UploadedAsset } from '../types.js';
import { markChanged, result, transact, type OpenDatabase } from './db.js';
import { browserImageSearch } from './imageSearch.js';

/** Wie im Server: höchstens 8 MB je Bild. */
export const MAX_IMAGE_BYTES = 8 * 1024 * 1024;

export interface AssetRecord {
  hash: string;
  mime: string;
  data: ArrayBuffer;
  asset: UploadedAsset;
}

export interface StoreImageInput {
  name: string;
  tags: string[];
  license: License;
}

/** Fehler beim Ablegen eines Bildes, mit der Meldung des Servers. */
export class ImageRejected extends Error {}

export async function sha256(data: Uint8Array<ArrayBuffer>): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', data);
  return [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, '0')).join('');
}

function cleanLicense(license: License): License {
  return {
    spdx: license.spdx.trim(),
    ...(license.author?.trim() ? { author: license.author.trim() } : {}),
    ...(license.sourceUrl?.trim() ? { sourceUrl: license.sourceUrl.trim() } : {}),
    attributionRequired: license.attributionRequired === true,
    ...(license.attributionText?.trim() ? { attributionText: license.attributionText.trim() } : {}),
  };
}

export function assetStore(open: OpenDatabase) {
  const urls = new Map<string, string>();

  const remember = (hash: string, mime: string, data: ArrayBuffer) => {
    if (!urls.has(hash)) urls.set(hash, URL.createObjectURL(new Blob([data], { type: mime })));
  };

  const read = (hash: string) =>
    transact(open, ['assets'], 'readonly', (transaction) =>
      result(transaction.objectStore('assets').get(hash) as IDBRequest<AssetRecord | undefined>),
    );

  /**
   * Bild ablegen (prüft Format, Größe und SVG); dieselbe Datei liefert den vorhandenen
   * Eintrag. `unsafeSvg` ist die Meldung für ein SVG mit Skript.
   */
  const store = async (
    bytes: Uint8Array,
    mime: string,
    input: StoreImageInput,
    unsafeSvg = 'Bitte ein SVG ohne Skripte und eingebettete Inhalte verwenden.',
  ): Promise<UploadedAsset> => {
    if (!isSupportedImage(mime)) throw new ImageRejected('Erlaubt sind PNG, JPG, SVG und WebP.');
    if (bytes.byteLength > MAX_IMAGE_BYTES) {
      throw new ImageRejected(
        `Bilder dürfen höchstens ${Math.round(MAX_IMAGE_BYTES / 1024 / 1024)} MB groß sein.`,
      );
    }
    if (mime === 'image/svg+xml' && !svgIsSafe(new TextDecoder().decode(bytes))) {
      throw new ImageRejected(unsafeSvg);
    }
    if (!input.name.trim()) throw new ImageRejected('Bitte einen Namen angeben.');
    if (!input.license.spdx.trim()) throw new ImageRejected('Bitte die Lizenz angeben.');

    const copy = bytes.slice();
    const hash = await sha256(copy);
    const data = copy.buffer;
    const size = imageSize(bytes, mime);
    const fresh: UploadedAsset = {
      id: newId(),
      kind: 'image',
      mime,
      hash,
      meta: {
        name: input.name.trim(),
        tags: input.tags,
        ...(size && size.width > 0 && size.height > 0
          ? { widthPx: size.width, heightPx: size.height }
          : {}),
      },
      license: cleanLicense(input.license),
      createdAt: new Date().toISOString(),
    };
    const stored = await transact(
      open,
      ['assets', 'settings'],
      'readwrite',
      async (transaction) => {
        const assets = transaction.objectStore('assets');
        const existing = (await result(assets.get(hash))) as AssetRecord | undefined;
        if (existing) return existing.asset;
        assets.put({ hash, mime, data, asset: fresh } satisfies AssetRecord);
        markChanged(transaction);
        return fresh;
      },
    );
    remember(hash, mime, data);
    return stored;
  };

  /** Objekt-URLs für diese Bilder bereitlegen; fehlende Dateien bleiben ohne Adresse. */
  const ensureUrls = async (hashes: Iterable<string>): Promise<void> => {
    const missing = [...new Set(hashes)].filter((hash) => !urls.has(hash));
    if (missing.length === 0) return;
    const records = await transact(open, ['assets'], 'readonly', (transaction) => {
      const assets = transaction.objectStore('assets');
      return Promise.all(
        missing.map((hash) => result(assets.get(hash) as IDBRequest<AssetRecord | undefined>)),
      );
    });
    for (const record of records) {
      if (record) remember(record.hash, record.mime, record.data);
    }
  };

  const assetUrl = (asset: Asset | undefined) => (asset ? urls.get(asset.hash) : undefined);

  /** Bilddatei aus einer `.ablatt`-Datei übernehmen; vorhandene Dateien bleiben. */
  const keep = (asset: Asset, data: ArrayBuffer) =>
    transact(open, ['assets', 'settings'], 'readwrite', async (transaction) => {
      const assets = transaction.objectStore('assets');
      if (!(await result(assets.get(asset.hash)))) {
        assets.put({ hash: asset.hash, mime: asset.mime, data, asset } satisfies AssetRecord);
        markChanged(transaction);
      }
    });

  return {
    read,
    keep,
    store,
    ensureUrls,
    assetUrl,

    /** Die Bild-Zugriffe des Backends; `fetchImpl` nur für Tests. */
    images(fetchImpl?: typeof fetch): Backend['images'] {
      const search = browserImageSearch(fetchImpl);
      return {
        assetUrl,
        async upload(file, fields) {
          const bytes = new Uint8Array(await file.arrayBuffer());
          return store(bytes, file.type, {
            name: fields.name,
            tags: (fields.tags ?? '')
              .split(',')
              .map((tag) => tag.trim())
              .filter(Boolean),
            license: fields.license,
          });
        },
        search: search.search,
        previewUrl: search.previewUrl,
        firstImages: search.firstImages,
        async importFound(source, item) {
          const image = await search.download(source, item);
          return store(
            image.data,
            image.mime,
            {
              name: item.title.trim().slice(0, 100) || item.id,
              tags: [
                source,
                `${source}:${item.id}`,
                ...(item.revision ? [`fassung:${item.revision}`] : []),
              ],
              license: image.license,
            },
            'Dieses Bild lässt sich nicht übernehmen.',
          );
        },
      };
    },
  };
}

export type AssetStore = ReturnType<typeof assetStore>;
