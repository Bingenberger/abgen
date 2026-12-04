/**
 * Server-Fassung: Alle Zugriffe gehen an die abgen-API desselben Ursprungs. Der Browser
 * spricht nie selbst mit fremden Diensten – Bildersuche und Vorschaubilder laufen über den
 * Server.
 */
import type { LibraryText, WordList, WordListInfo } from '@abgen/text';
import { serverApi } from '../api/serverApi.js';
import type { Backend, FirstImage, ImageSearchResult, TextFacets, UploadedAsset } from './types.js';

const HEADERS = { 'X-Abgen-Request': '1' };

/** Wörter je Anfrage an `/api/images/first`. */
const FIRST_IMAGES_CHUNK = 40;

async function json<T>(response: Response, fallback: string): Promise<T> {
  if (!response.ok) {
    const problem = (await response.json().catch(() => ({}))) as { error?: string };
    throw new Error(problem.error ?? fallback);
  }
  return (await response.json()) as T;
}

const SEARCH_FAILED = 'Die Bildsuche ist gerade nicht möglich.';

const lists = new Map<string, Promise<WordList>>();

export const backend = {
  capabilities: {
    accounts: true,
    share: true,
    schoolLibrary: true,
    collaboration: true,
    phoneUpload: true,
    revisions: true,
    schoolGallery: true,
    pdfService: true,
    localBackup: false,
    directImageSearch: false,
  },

  api: serverApi,

  images: {
    assetUrl: (asset) => (asset ? `/api/assets/${asset.hash}` : undefined),

    async upload(file, fields) {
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
        headers: HEADERS,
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
      return ((await response.json()) as { asset: UploadedAsset }).asset;
    },

    async search(source, query, page = 1) {
      const params = new URLSearchParams({ source, q: query, page: String(page) });
      return json<ImageSearchResult>(
        await fetch(`/api/images/search?${params}`, {
          headers: HEADERS,
          credentials: 'same-origin',
        }),
        SEARCH_FAILED,
      );
    },

    previewUrl: (source, url) => `/api/images/preview?${new URLSearchParams({ source, url })}`,

    async importFound(source, item) {
      const result = await json<{ asset: UploadedAsset }>(
        await fetch('/api/images/import', {
          method: 'POST',
          headers: { ...HEADERS, 'Content-Type': 'application/json' },
          credentials: 'same-origin',
          body: JSON.stringify({
            source,
            id: item.id,
            title: item.title,
            url: item.full,
            ...(item.revision ? { revision: item.revision } : {}),
          }),
        }),
        SEARCH_FAILED,
      );
      return result.asset;
    },

    async firstImages(words) {
      const out: FirstImage[] = [];
      for (let start = 0; start < words.length; start += FIRST_IMAGES_CHUNK) {
        const response = await fetch('/api/images/first', {
          method: 'POST',
          headers: { ...HEADERS, 'Content-Type': 'application/json' },
          credentials: 'same-origin',
          body: JSON.stringify({ words: words.slice(start, start + FIRST_IMAGES_CHUNK) }),
        });
        out.push(...(await json<{ items: FirstImage[] }>(response, SEARCH_FAILED)).items);
      }
      return out;
    },
  },

  wordLists: {
    async list() {
      const response = await fetch('/api/wordlists', {
        headers: HEADERS,
        credentials: 'same-origin',
      });
      return (await json<{ lists: WordListInfo[] }>(response, 'Die Wortlisten fehlen.')).lists;
    },

    get(id) {
      let pending = lists.get(id);
      if (!pending) {
        pending = fetch(`/api/wordlists/${encodeURIComponent(id)}`, {
          headers: HEADERS,
          credentials: 'same-origin',
        })
          .then((response) => json<{ list: WordList }>(response, 'Die Wortliste fehlt.'))
          .then((body) => body.list);
        pending.catch(() => lists.delete(id));
        lists.set(id, pending);
      }
      return pending;
    },
  },

  async texts(filter) {
    const params = new URLSearchParams();
    for (const [key, value] of Object.entries(filter)) {
      if (value !== undefined && value !== '') params.set(key, String(value));
    }
    const response = await fetch(`/api/library/texts?${params}`, {
      headers: HEADERS,
      credentials: 'same-origin',
    });
    if (!response.ok) throw new Error('Die Texte ließen sich nicht laden.');
    return (await response.json()) as { texts: LibraryText[]; facets: TextFacets };
  },

  personalDictionary: {
    async load() {
      const response = await fetch('/api/dictionary', { credentials: 'same-origin' });
      if (!response.ok) return [];
      const body = (await response.json()) as { dictionary: { spelling?: string[] } };
      return body.dictionary.spelling ?? [];
    },
    async save(words) {
      await fetch('/api/dictionary', {
        method: 'PUT',
        headers: { ...HEADERS, 'Content-Type': 'application/json' },
        credentials: 'same-origin',
        body: JSON.stringify({ spelling: words }),
      });
    },
  },

  async dictionaryFiles(locale) {
    const base = `/dictionaries/${locale}`;
    const [aff, dic] = await Promise.all([
      fetch(`${base}/index.aff`).then((response) => (response.ok ? response.text() : null)),
      fetch(`${base}/index.dic`).then((response) => (response.ok ? response.text() : null)),
    ]);
    return aff && dic ? { aff, dic } : null;
  },

  fontUrl: (fontId, file) => `/fonts/${fontId}/${encodeURIComponent(file)}`,
} satisfies Backend;
