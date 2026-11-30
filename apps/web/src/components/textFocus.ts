/**
 * Darf ein gerade eingefügtes Textfeld den Fokus übernehmen? Nur wenn niemand
 * inzwischen in ein anderes Eingabefeld gewechselt ist – sonst landete etwa ein
 * schnell eingetippter Wert für „X“ im neuen Text.
 */
export function canTakeFocus(active: Element | null): boolean {
  if (!active || active === active.ownerDocument.body) return true;
  if (active.closest('[contenteditable="true"], [contenteditable=""]')) return false;
  return !['INPUT', 'SELECT', 'TEXTAREA'].includes(active.tagName);
}
