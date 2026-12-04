/**
 * HTML-Fassung: Vor dem ersten Druck über den Browser sagen, welche Einstellungen das
 * Blatt maßstabsgetreu machen (der PDF-Dienst des Servers braucht das nicht).
 */
export const PRINT_HINT_KEY = 'abgen-druck-hinweis';

export function needsPrintHint(
  pdfService: boolean,
  storage: Pick<Storage, 'getItem'> | undefined = globalThis.localStorage,
): boolean {
  if (pdfService) return false;
  try {
    return storage?.getItem(PRINT_HINT_KEY) !== 'ja';
  } catch {
    return true;
  }
}

export function BrowserPrintHint({ onAccept }: { onAccept(): void }) {
  return (
    <div className="image-search-notice" role="note">
      <p>
        Gleich öffnet sich der Druckdialog deines Browsers. Damit das Blatt maßstabsgetreu wird:
        Ränder „Keine“, Skalierung „100 %“, Hintergrundgrafiken an. Ein PDF bekommst du über „Als
        PDF speichern“.
      </p>
      <button
        type="button"
        className="primary"
        onClick={() => {
          try {
            localStorage.setItem(PRINT_HINT_KEY, 'ja');
          } catch {
            // Ohne Speicher erscheint der Hinweis beim nächsten Mal wieder.
          }
          onAccept();
        }}
      >
        Verstanden
      </button>
    </div>
  );
}
