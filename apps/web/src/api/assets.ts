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
