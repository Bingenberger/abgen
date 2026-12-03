import type { WordList, WordListInfo } from '@abgen/text';
import type { FoundImage, ImageSource } from './assets.js';

/** Wortlisten der Werkstatt und „erstes Bild je Wort“ (Server: `routes/wordlists.ts`). */

export interface FirstImage {
  word: string;
  source: ImageSource | null;
  image: FoundImage | null;
}

const HEADERS = { 'X-Abgen-Request': '1' };
/** Höchstens so viele Wörter je Abruf (Grenze des Servers). */
export const FIRST_IMAGES_CHUNK = 40;

async function json<T>(response: Response, fallback: string): Promise<T> {
  if (!response.ok) {
    const problem = (await response.json().catch(() => ({}))) as { error?: string };
    throw new Error(problem.error ?? fallback);
  }
  return (await response.json()) as T;
}

export async function fetchWordLists(): Promise<WordListInfo[]> {
  const response = await fetch('/api/wordlists', { headers: HEADERS, credentials: 'same-origin' });
  return (await json<{ lists: WordListInfo[] }>(response, 'Die Wortlisten fehlen.')).lists;
}

const lists = new Map<string, Promise<WordList>>();

/** Eine eingebaute Liste; einmal je Sitzung geladen. */
export function fetchWordList(id: string): Promise<WordList> {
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
}

/** Je Wort der erste Treffer (BildWort, dann ARASAAC); in Paketen zu 40 Wörtern. */
export async function fetchFirstImages(words: readonly string[]): Promise<FirstImage[]> {
  const out: FirstImage[] = [];
  for (let start = 0; start < words.length; start += FIRST_IMAGES_CHUNK) {
    const response = await fetch('/api/images/first', {
      method: 'POST',
      headers: { ...HEADERS, 'Content-Type': 'application/json' },
      credentials: 'same-origin',
      body: JSON.stringify({ words: words.slice(start, start + FIRST_IMAGES_CHUNK) }),
    });
    out.push(
      ...(await json<{ items: FirstImage[] }>(response, 'Die Bildsuche ist gerade nicht möglich.'))
        .items,
    );
  }
  return out;
}
