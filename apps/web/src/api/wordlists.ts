/** Wortlisten und Bildwörter. Die Umsetzung kommt aus `#backend`. */
import type { WordList, WordListInfo } from '@abgen/text';
import { backend } from '../backend/index.js';
import type { FirstImage } from '../backend/types.js';

export type { FirstImage };

export function fetchWordLists(): Promise<WordListInfo[]> {
  return backend.wordLists.list();
}

export function fetchWordList(id: string): Promise<WordList> {
  return backend.wordLists.get(id);
}

export function fetchFirstImages(words: readonly string[]): Promise<FirstImage[]> {
  return backend.images.firstImages(words);
}
