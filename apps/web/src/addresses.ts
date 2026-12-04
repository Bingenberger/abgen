/**
 * Adressen innerhalb von abgen. Nur Parameter, keine Pfade: So funktionieren sie auch in der
 * HTML-Fassung, die als Datei (`file://`) oder in einem Unterordner (GitHub Pages) liegt.
 */

/** Tafelbild eines Blattes, relativ zur aktuellen Seite. */
export function boardUrl(documentId: string, base: string = window.location.href): string {
  const url = new URL(base);
  url.search = `?tafel=${encodeURIComponent(documentId)}`;
  url.hash = '';
  return url.href;
}
