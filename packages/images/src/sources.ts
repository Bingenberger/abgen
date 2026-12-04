import type { License } from '@abgen/model';

/**
 * Bildsuche in freien Sammlungen (ARASAAC, BildWort, Schulgalerie). In der Server-Fassung
 * ruft nur der Server diese Funktionen auf – der Browser spricht dort keine fremden Dienste
 * an. Die HTML-Fassung ohne Server ruft ARASAAC und BildWort direkt aus dem Browser auf.
 * Gewählte Bilder werden in beiden Fällen ins eigene Bildlager kopiert.
 */

export const IMAGE_SOURCES = ['arasaac', 'bildwort', 'galerie'] as const;
export type ImageSource = (typeof IMAGE_SOURCES)[number];

export interface SourceConfig {
  /** Adresse der Schulgalerie (JSON-API v1); leer = abgeschaltet. */
  galleryOrigin: string;
  /** Optionaler Zugangsschlüssel einer nicht öffentlichen Galerie. */
  galleryToken?: string;
  /** Kennung in der Anfrage (Server); ohne Angabe kein `User-Agent` (Browser). */
  userAgent?: string;
  /** Für Tests austauschbar. */
  fetch?: typeof fetch;
}

export interface FoundImage {
  id: string;
  title: string;
  /** Vorschaubild. */
  thumb: string;
  /** Bild, das ins Bildlager kopiert wird. */
  full: string;
  license: License;
  /** Fassung des Symbols (BildWort): Spätere Überarbeitungen ändern das Blatt nicht. */
  revision?: string;
}

export interface SearchResult {
  items: FoundImage[];
  page: number;
  more: boolean;
}

export class SourceError extends Error {
  constructor(
    message: string,
    readonly status = 502,
  ) {
    super(message);
  }
}

const PER_PAGE = 30;
const TIMEOUT_MS = 8_000;
const MAX_JSON = 2 * 1024 * 1024;
export const MAX_SOURCE_IMAGE = 8 * 1024 * 1024;
/** Kennung, mit der der Server bei den Sammlungen anfragt. */
export const SERVER_USER_AGENT = 'abgen/1.0 (Arbeitsblatt-Editor; Bildsuche)';

const ARASAAC_LICENSE: License = {
  spdx: 'CC-BY-NC-SA-4.0',
  author: 'Sergio Palao (ARASAAC)',
  attributionRequired: true,
  attributionText: 'Piktogramm: Sergio Palao · ARASAAC (arasaac.org) · CC BY-NC-SA 4.0',
};

const BILDWORT_ATTRIBUTION = 'symbole.urff.app · CC BY 4.0';

async function get(url: string, config: SourceConfig, init: RequestInit = {}): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    return await (config.fetch ?? fetch)(url, {
      ...init,
      headers: {
        ...(config.userAgent ? { 'User-Agent': config.userAgent } : {}),
        ...(init.headers ?? {}),
      },
      redirect: 'error',
      signal: controller.signal,
    });
  } catch {
    throw new SourceError('Die Bildsammlung ist gerade nicht erreichbar.');
  } finally {
    clearTimeout(timer);
  }
}

async function readJson(url: string, config: SourceConfig, init?: RequestInit): Promise<unknown> {
  const response = await get(url, config, init);
  // ARASAAC antwortet ohne Treffer mit 404.
  if (response.status === 404) return null;
  if (!response.ok) throw new SourceError('Die Bildsammlung hat die Suche abgelehnt.');
  const text = await response.text();
  if (text.length > MAX_JSON) throw new SourceError('Die Antwort der Bildsammlung ist zu groß.');
  try {
    return JSON.parse(text) as unknown;
  } catch {
    throw new SourceError('Die Antwort der Bildsammlung ist unverständlich.');
  }
}

type Raw = Record<string, unknown>;
const text = (value: unknown) => (typeof value === 'string' ? value : '');

async function arasaac(query: string, page: number, config: SourceConfig): Promise<SearchResult> {
  const data = await readJson(
    `https://api.arasaac.org/v1/pictograms/de/search/${encodeURIComponent(query)}`,
    config,
  );
  const list = (Array.isArray(data) ? data : []) as Raw[];
  const valid = list.filter((entry) => Number.isInteger(entry._id));
  const items = valid.slice((page - 1) * PER_PAGE, page * PER_PAGE).map((entry) => {
    const id = String(entry._id);
    const keywords = Array.isArray(entry.keywords) ? (entry.keywords as Raw[]) : [];
    return {
      id,
      title: text(keywords[0]?.keyword) || query,
      thumb: `https://static.arasaac.org/pictograms/${id}/${id}_300.png`,
      full: `https://static.arasaac.org/pictograms/${id}/${id}_500.png`,
      license: { ...ARASAAC_LICENSE, sourceUrl: `https://arasaac.org/pictograms/de/${id}` },
    };
  });
  return { items, page, more: valid.length > page * PER_PAGE };
}

async function bildwort(query: string, page: number, config: SourceConfig): Promise<SearchResult> {
  const params = new URLSearchParams({
    q: query,
    limit: String(PER_PAGE),
    offset: String((page - 1) * PER_PAGE),
    // Suchen aus abgen nicht in die Redaktionsliste fehlender Wörter schreiben.
    report: '0',
  });
  const data = (await readJson(`https://symbole.urff.app/api/v1/search?${params}`, config)) as Raw;
  const list = (Array.isArray(data?.items) ? data.items : []) as Raw[];
  const items = list
    .map((entry): FoundImage | null => {
      const id = text(entry.id);
      // Am liebsten die SVG: durchsichtig und in jeder Größe scharf; sonst die
      // durchsichtige PNG, erst zuletzt die PNG mit weißem Hintergrund.
      const transparent = text(entry.transparentPngUrl);
      const full = text(entry.svgUrl) || transparent || text(entry.imageUrl);
      if (!id || !full) return null;
      return {
        id,
        title: text(entry.label) || text(entry.description) || id,
        // Auch die Vorschau ohne weißen Hintergrund, damit man sieht, was man bekommt.
        thumb: transparent || text(entry.imageUrl) || full,
        full,
        ...(text(entry.revision) ? { revision: text(entry.revision) } : {}),
        license: {
          spdx: text(entry.license) || 'CC-BY-4.0',
          author: text(entry.attribution) || 'symbole.urff.app',
          sourceUrl: `https://symbole.urff.app/api/v1/symbols/${encodeURIComponent(id)}`,
          attributionRequired: true,
          attributionText: BILDWORT_ATTRIBUTION,
        },
      };
    })
    .filter((entry): entry is FoundImage => entry !== null);
  return { items, page, more: typeof data?.nextOffset === 'number' && data.nextOffset > 0 };
}

async function galerie(query: string, page: number, config: SourceConfig): Promise<SearchResult> {
  const origin = config.galleryOrigin;
  if (!origin) throw new SourceError('Die Schulgalerie ist nicht eingerichtet.', 404);
  const params = new URLSearchParams({ page: String(page), per_page: String(PER_PAGE) });
  if (query) params.set('q', query);
  const data = (await readJson(`${origin}/api/v1/images?${params}`, config, {
    ...(config.galleryToken ? { headers: { Authorization: `Bearer ${config.galleryToken}` } } : {}),
  })) as Raw;
  const media = (path: unknown) =>
    typeof path === 'string' && /^\/media\/(thumbnails|display)\/[\w.-]+$/.test(path)
      ? origin + path
      : '';
  const items = ((Array.isArray(data?.items) ? data.items : []) as Raw[])
    .map((entry) => ({
      id: String(entry.id),
      title:
        text(entry.description) ||
        (Array.isArray(entry.tags) ? (entry.tags as string[]).join(', ') : '') ||
        'Bild',
      thumb: media(entry.thumbnail_url),
      full: media(entry.display_url),
      license: {
        spdx: 'CC0-1.0',
        attributionRequired: false,
        sourceUrl: `${origin}/`,
      },
    }))
    .filter((entry) => entry.thumb && entry.full);
  const pages = typeof data?.total_pages === 'number' ? data.total_pages : 0;
  return { items, page, more: page < pages };
}

/** Bilder einer Sammlung suchen; Suchwort höchstens 100 Zeichen. */
export async function searchImages(
  source: ImageSource,
  query: string,
  page: number,
  config: SourceConfig,
): Promise<SearchResult> {
  const q = query.trim().slice(0, 100);
  const n = Math.max(1, Math.min(50, Math.trunc(page) || 1));
  if (source === 'galerie') return galerie(q, n, config);
  if (!q) return { items: [], page: n, more: false };
  return source === 'arasaac' ? arasaac(q, n, config) : bildwort(q, n, config);
}

/** Lädt der Server diese Adresse für diese Quelle? Nur feste Bildadressen der Sammlung. */
export function trustedImageUrl(source: ImageSource, url: string, config: SourceConfig): boolean {
  if (source === 'arasaac') {
    return /^https:\/\/static\.arasaac\.org\/pictograms\/\d+\/\d+_(300|500)\.png$/.test(url);
  }
  if (source === 'bildwort') {
    return /^https:\/\/(bilder\.bildwort\.app|symbole\.urff\.app)\/images\/[0-9a-f]{16,}\.(png|svg)$/.test(
      url,
    );
  }
  if (!config.galleryOrigin) return false;
  return (
    url.startsWith(`${config.galleryOrigin}/media/`) &&
    /^\/media\/(thumbnails|display)\/[\w.-]+$/.test(url.slice(config.galleryOrigin.length))
  );
}

/** Bild einer Sammlung laden: nur Rasterbilder (oder SVG), mit Größengrenze. */
export async function fetchImage(
  url: string,
  config: SourceConfig,
): Promise<{ data: Uint8Array; mime: string }> {
  const response = await get(url, config);
  if (!response.ok) throw new SourceError('Das Bild ließ sich nicht laden.');
  const mime = (response.headers.get('Content-Type') ?? '').split(';')[0]!.trim().toLowerCase();
  if (!/^image\/(png|jpeg|webp|svg\+xml)$/.test(mime)) {
    throw new SourceError('Die Sammlung lieferte kein Bild.');
  }
  const data = new Uint8Array(await response.arrayBuffer());
  if (data.length > MAX_SOURCE_IMAGE) throw new SourceError('Das Bild ist zu groß.');
  return { data, mime };
}

/** Lizenzangaben, wie das Bildlager sie speichert. */
export interface StoredLicense {
  spdx: string;
  author?: string;
  sourceUrl?: string;
  attributionRequired: boolean;
  attributionText?: string;
}

/**
 * Lizenz eines übernommenen Bildes – aus der Quelle bestimmt, nie aus Angaben, die der
 * Browser mitschickt.
 */
export function importLicense(source: ImageSource, id: string, origin: string): StoredLicense {
  if (source === 'arasaac') {
    return {
      spdx: 'CC-BY-NC-SA-4.0',
      author: 'Sergio Palao (ARASAAC)',
      sourceUrl: `https://arasaac.org/pictograms/de/${encodeURIComponent(id)}`,
      attributionRequired: true,
      attributionText: 'Piktogramm: Sergio Palao · ARASAAC (arasaac.org) · CC BY-NC-SA 4.0',
    };
  }
  if (source === 'bildwort') {
    return {
      spdx: 'CC-BY-4.0',
      author: 'symbole.urff.app',
      sourceUrl: `https://symbole.urff.app/api/v1/symbols/${encodeURIComponent(id)}`,
      attributionRequired: true,
      attributionText: BILDWORT_ATTRIBUTION,
    };
  }
  return { spdx: 'CC0-1.0', attributionRequired: false, sourceUrl: `${origin}/` };
}
