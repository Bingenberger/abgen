import type { Facet, LibraryText, TextFilter } from '@abgen/text';

/** Textbibliothek (Server: `routes/library.ts`). */

export interface TextFacets {
  topics: Facet[];
  types: Facet[];
  foci: Facet[];
}

export async function fetchTexts(
  filter: TextFilter,
): Promise<{ texts: LibraryText[]; facets: TextFacets }> {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(filter)) {
    if (value !== undefined && value !== '') params.set(key, String(value));
  }
  const response = await fetch(`/api/library/texts?${params}`, {
    headers: { 'X-Abgen-Request': '1' },
    credentials: 'same-origin',
  });
  if (!response.ok) throw new Error('Die Texte ließen sich nicht laden.');
  return (await response.json()) as { texts: LibraryText[]; facets: TextFacets };
}
