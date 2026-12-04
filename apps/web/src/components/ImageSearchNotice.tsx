/**
 * HTML-Fassung: Vor der ersten Bildersuche sagen, dass der Browser die Bildsammlungen
 * direkt anfragt (in der Server-Fassung übernimmt das der Server).
 */
export const SEARCH_NOTICE_KEY = 'abgen-bildersuche-hinweis';

export function needsSearchNotice(
  direct: boolean,
  storage: Pick<Storage, 'getItem'> | undefined = globalThis.localStorage,
): boolean {
  if (!direct) return false;
  try {
    return storage?.getItem(SEARCH_NOTICE_KEY) !== 'ja';
  } catch {
    return true;
  }
}

export function ImageSearchNotice({ onAccept }: { onAccept(): void }) {
  return (
    <div className="image-search-notice" role="note">
      <p>
        Wenn du hier suchst oder ein Bild übernimmst, verbindet sich dein Browser direkt mit der
        Bildsammlung. Dabei sieht der Dienst deine Internetadresse und dein Suchwort:
      </p>
      <ul>
        <li>
          <strong>ARASAAC</strong> (Regierung von Aragón, Spanien) –{' '}
          <a href="https://arasaac.org/privacy-policy" target="_blank" rel="noreferrer">
            Datenschutz
          </a>
        </li>
        <li>
          <strong>BildWort</strong> (symbole.urff.app, Christian Urff) –{' '}
          <a href="https://symbole.urff.app/hilfe#datenschutz" target="_blank" rel="noreferrer">
            Datenschutz
          </a>
        </li>
      </ul>
      <p>Gib keine Namen von Kindern als Suchwort ein.</p>
      <button
        type="button"
        className="primary"
        onClick={() => {
          try {
            localStorage.setItem(SEARCH_NOTICE_KEY, 'ja');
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
