/**
 * Adressen innerhalb von abgen. Nur Parameter, keine Pfade: So funktionieren sie auch in der
 * HTML-Fassung, die als Datei (`file://`) oder in einem Unterordner (GitHub Pages) liegt.
 */

/** Diese Seite mit anderen Parametern (z. B. Druckvorschau `druck=…`). */
export function pageUrl(search: string, base: string = window.location.href): string {
  const url = new URL(base);
  url.search = search ? `?${search}` : '';
  url.hash = '';
  return url.href;
}

/** Tafelbild eines Blattes, relativ zur aktuellen Seite. */
export function boardUrl(documentId: string, base: string = window.location.href): string {
  return pageUrl(`tafel=${encodeURIComponent(documentId)}`, base);
}
