import type { Asset, License } from '@abgen/model';

export interface UploadedAsset extends Asset {
  createdAt?: string;
}

export interface UploadFields {
  name: string;
  tags?: string;
  license: License;
}

/** Adresse einer Asset-Datei; der Server liefert sie über ihren SHA-256 aus. */
export function assetUrl(asset: Asset | undefined): string | undefined {
  return asset ? `/api/assets/${asset.hash}` : undefined;
}

/** Bild mit Lizenzangaben hochladen (Phase 2.4). */
export async function uploadImage(file: File, fields: UploadFields): Promise<UploadedAsset> {
  const body = new FormData();
  body.append('name', fields.name);
  if (fields.tags) body.append('tags', fields.tags);
  body.append('license.spdx', fields.license.spdx);
  if (fields.license.author) body.append('license.author', fields.license.author);
  if (fields.license.sourceUrl) body.append('license.sourceUrl', fields.license.sourceUrl);
  body.append('license.attributionRequired', String(fields.license.attributionRequired));
  if (fields.license.attributionText) {
    body.append('license.attributionText', fields.license.attributionText);
  }
  body.append('file', file);

  const response = await fetch('/api/assets', {
    headers: { 'X-Abgen-Request': '1' },
    method: 'POST',
    body,
    credentials: 'same-origin',
  });
  if (!response.ok) {
    const problem = (await response.json().catch(() => ({}))) as {
      message?: string;
      error?: string;
      problems?: { message: string }[];
    };
    throw new Error(
      problem.problems?.[0]?.message ??
        problem.message ??
        problem.error ??
        'Das Bild konnte nicht hochgeladen werden.',
    );
  }
  const result = (await response.json()) as { asset: UploadedAsset };
  return result.asset;
}

/** Bildsammlungen der Suche (Server: `apps/server/src/images/sources.ts`). */
export type ImageSource = 'arasaac' | 'bildwort' | 'galerie';

export interface FoundImage {
  id: string;
  title: string;
  thumb: string;
  full: string;
  revision?: string;
}

export interface ImageSearchResult {
  items: FoundImage[];
  page: number;
  more: boolean;
}

async function json<T>(response: Response): Promise<T> {
  if (!response.ok) {
    const problem = (await response.json().catch(() => ({}))) as { error?: string };
    throw new Error(problem.error ?? 'Die Bildsuche ist gerade nicht möglich.');
  }
  return (await response.json()) as T;
}

/** In einer Sammlung suchen; der Server fragt die Sammlung an. */
export async function searchImages(
  source: ImageSource,
  query: string,
  page = 1,
): Promise<ImageSearchResult> {
  const params = new URLSearchParams({ source, q: query, page: String(page) });
  return json(
    await fetch(`/api/images/search?${params}`, {
      headers: { 'X-Abgen-Request': '1' },
      credentials: 'same-origin',
    }),
  );
}

/** Vorschaubild über den eigenen Server (der Browser spricht keine fremden Dienste an). */
export function previewUrl(source: ImageSource, url: string): string {
  return `/api/images/preview?${new URLSearchParams({ source, url })}`;
}

/** Gefundenes Bild ins Bildlager übernehmen; die Lizenz bestimmt der Server. */
export async function importImage(source: ImageSource, item: FoundImage): Promise<UploadedAsset> {
  const result = await json<{ asset: UploadedAsset }>(
    await fetch('/api/images/import', {
      method: 'POST',
      headers: { 'X-Abgen-Request': '1', 'Content-Type': 'application/json' },
      credentials: 'same-origin',
      body: JSON.stringify({
        source,
        id: item.id,
        title: item.title,
        url: item.full,
        ...(item.revision ? { revision: item.revision } : {}),
      }),
    }),
  );
  return result.asset;
}
