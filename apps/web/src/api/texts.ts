/** Textbibliothek. Die Umsetzung kommt aus `#backend`. */
import type { LibraryText, TextFilter } from '@abgen/text';
import { backend } from '../backend/index.js';
import type { TextFacets } from '../backend/types.js';

export type { TextFacets };

export function fetchTexts(
  filter: TextFilter,
): Promise<{ texts: LibraryText[]; facets: TextFacets }> {
  return backend.texts(filter);
}
