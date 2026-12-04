/**
 * Bilder: Adresse, Hochladen, Bildersuche. Die Umsetzung kommt aus `#backend`.
 */
import type { Asset } from '@abgen/model';
import { backend } from '../backend/index.js';
import type {
  FoundImage,
  ImageSearchResult,
  ImageSource,
  UploadedAsset,
  UploadFields,
} from '../backend/types.js';

export type { FoundImage, ImageSearchResult, ImageSource, UploadedAsset, UploadFields };

export function assetUrl(asset: Asset | undefined): string | undefined {
  return backend.images.assetUrl(asset);
}

export function uploadImage(file: File, fields: UploadFields): Promise<UploadedAsset> {
  return backend.images.upload(file, fields);
}

export function searchImages(
  source: ImageSource,
  query: string,
  page = 1,
): Promise<ImageSearchResult> {
  return backend.images.search(source, query, page);
}

export function previewUrl(source: ImageSource, url: string): string {
  return backend.images.previewUrl(source, url);
}

export function importImage(source: ImageSource, item: FoundImage): Promise<UploadedAsset> {
  return backend.images.importFound(source, item);
}
