import type { Asset, FontId, License, Locale } from '@abgen/model';
import type { Facet, LibraryText, TextFilter, WordList, WordListInfo } from '@abgen/text';
import type { serverApi } from '../api/serverApi.js';

/** Was die jeweilige Fassung kann; die Oberfläche blendet Fehlendes aus. */
export interface Capabilities {
  accounts: boolean;
  share: boolean;
  schoolLibrary: boolean;
  collaboration: boolean;
  phoneUpload: boolean;
  revisions: boolean;
  schoolGallery: boolean;
  pdfService: boolean;
  localBackup: boolean;
  /** Der Browser fragt die Bildsammlungen selbst (HTML-Fassung, mit Datenschutzhinweis). */
  directImageSearch: boolean;
}

/** Die Aufrufe der abgen-API, wie die Server-Fassung sie anbietet. */
export type Api = typeof serverApi;

export interface UploadedAsset extends Asset {
  createdAt?: string;
}

export interface UploadFields {
  name: string;
  tags?: string;
  license: License;
}

/** Bildquelle der Suche: ARASAAC, BildWort oder die Galerie der Schule. */
export type ImageSource = 'arasaac' | 'bildwort' | 'galerie';

export interface FoundImage {
  id: string;
  title: string;
  thumb: string;
  full: string;
  /** Galerie: Prüfwert des Bildes. */
  revision?: string;
}

export interface ImageSearchResult {
  items: FoundImage[];
  page: number;
  more: boolean;
}

/** Erstes Bild zu einem Wort (Bildwörter der Wortlisten-Werkstatt). */
export interface FirstImage {
  word: string;
  source: ImageSource | null;
  image: FoundImage | null;
}

export interface TextFacets {
  topics: Facet[];
  types: Facet[];
  foci: Facet[];
}

/** Sicherung aller Blätter (nur HTML-Fassung). */
/** Erinnerung ans Sichern: noch nie gesichert, Sicherung zu alt oder nicht nötig. */
export type BackupDue = 'never' | 'stale' | false;

export interface BackupAccess {
  write(now?: Date): Promise<{ blob: Blob; fileName: string }>;
  read(file: File): Promise<{ documents: number; templates: number; skipped: number }>;
  due(now?: Date): Promise<BackupDue>;
}

/** Alle Zugriffe der Web-App nach außen – Server oder Browser. */
export interface Backend {
  capabilities: Capabilities;
  api: Api;
  images: {
    assetUrl(asset: Asset | undefined): string | undefined;
    upload(file: File, fields: UploadFields): Promise<UploadedAsset>;
    search(source: ImageSource, query: string, page?: number): Promise<ImageSearchResult>;
    previewUrl(source: ImageSource, url: string): string;
    importFound(source: ImageSource, item: FoundImage): Promise<UploadedAsset>;
    firstImages(words: readonly string[]): Promise<FirstImage[]>;
  };
  wordLists: { list(): Promise<WordListInfo[]>; get(id: string): Promise<WordList> };
  texts(filter: TextFilter): Promise<{ texts: LibraryText[]; facets: TextFacets }>;
  personalDictionary: { load(): Promise<string[]>; save(words: string[]): Promise<void> };
  dictionaryFiles(locale: Locale): Promise<{ aff: string; dic: string } | null>;
  fontUrl(fontId: FontId, file: string): string;
  backup?: BackupAccess;
}
