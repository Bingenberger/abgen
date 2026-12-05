/**
 * Arbeitsblatt über einen Link öffnen: `?oeffnen=<Adresse einer .ablatt-Datei>`.
 * Die Datei wird geladen und wie beim Einlesen von Hand geprüft und angelegt.
 */
export const MAX_LINK_BYTES = 64 * 1024 * 1024;

/** Adresse aus `?oeffnen=` – nur http(s), sonst null. */
export function linkOpenRequest(
  location: Pick<Location, 'search' | 'href'> = window.location,
): URL | null {
  const raw = new URLSearchParams(location.search).get('oeffnen');
  if (!raw) return null;
  try {
    const url = new URL(raw, location.href);
    return url.protocol === 'https:' || url.protocol === 'http:' ? url : null;
  } catch {
    return null;
  }
}

/** Parameter aus der Adresszeile entfernen, damit ein Neuladen nicht erneut einliest. */
export function clearLinkOpenRequest(): void {
  const url = new URL(window.location.href);
  url.searchParams.delete('oeffnen');
  window.history.replaceState(window.history.state, '', url);
}

export class LinkOpenError extends Error {}

/** Lädt die Datei als `File` (Name aus dem letzten Pfadteil). */
export async function fetchLinkedFile(url: URL, fetcher: typeof fetch = fetch): Promise<File> {
  let response: Response;
  try {
    response = await fetcher(url, { credentials: 'omit' });
  } catch {
    throw new LinkOpenError(
      'Die Datei ließ sich nicht laden. Entweder ist die Adresse nicht erreichbar oder der Server erlaubt den Abruf von anderen Seiten nicht.',
    );
  }
  if (!response.ok)
    throw new LinkOpenError(`Die Datei ließ sich nicht laden (Fehler ${response.status}).`);
  const length = Number(response.headers.get('content-length') ?? '0');
  if (length > MAX_LINK_BYTES) throw new LinkOpenError('Die Datei ist zu groß.');
  const blob = await response.blob();
  if (blob.size > MAX_LINK_BYTES) throw new LinkOpenError('Die Datei ist zu groß.');
  const name = decodeURIComponent(url.pathname.split('/').pop() || 'arbeitsblatt.ablatt');
  return new File([blob], name, { type: 'application/zip' });
}
