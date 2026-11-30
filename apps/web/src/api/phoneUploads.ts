/** Bilder vom Smartphone (Server: `apps/server/src/routes/phoneUploads.ts`). */

const HEADERS = { 'X-Abgen-Request': '1' };

async function problem(response: Response, fallback: string): Promise<Error> {
  const body = (await response.json().catch(() => ({}))) as { error?: string };
  return new Error(body.error ?? fallback);
}

export interface PhoneLink {
  token: string;
  expiresAt: number;
}

/** Neuen Link fürs Smartphone anlegen (angemeldet). */
export async function createPhoneLink(): Promise<PhoneLink> {
  const response = await fetch('/api/phone-uploads', {
    method: 'POST',
    headers: HEADERS,
    credentials: 'same-origin',
  });
  if (!response.ok) throw await problem(response, 'Der Smartphone-Link ließ sich nicht anlegen.');
  return (await response.json()) as PhoneLink;
}

/** Eingegangene Bilder; `null`, wenn der Link abgelaufen ist. */
export async function listPhoneImages(
  token: string,
): Promise<{ index: number; mime: string }[] | null> {
  const response = await fetch(`/api/phone-uploads/${token}`, { credentials: 'same-origin' });
  if (response.status === 404) return null;
  if (!response.ok) throw await problem(response, 'Die Bilder ließen sich nicht abrufen.');
  return ((await response.json()) as { images: { index: number; mime: string }[] }).images;
}

/** Ein eingegangenes Bild als Datei. */
export async function fetchPhoneImage(token: string, index: number, mime: string): Promise<File> {
  const response = await fetch(`/api/phone-uploads/${token}/${index}`, {
    credentials: 'same-origin',
  });
  if (!response.ok) throw await problem(response, 'Das Bild ließ sich nicht abrufen.');
  const extension = mime === 'image/png' ? 'png' : mime === 'image/webp' ? 'webp' : 'jpg';
  return new File([await response.blob()], `Foto ${index + 1}.${extension}`, { type: mime });
}

/** Handy-Seite: Gilt der Link noch? */
export async function phoneLinkStatus(token: string): Promise<{ count: number } | null> {
  const response = await fetch(`/api/phone-uploads/${encodeURIComponent(token)}/status`);
  if (!response.ok) return null;
  return (await response.json()) as { count: number };
}

/** Handy-Seite: ein Bild senden; liefert die Anzahl gesendeter Bilder. */
export async function sendPhoneImage(token: string, image: Blob): Promise<number> {
  const body = new FormData();
  body.append('file', image, 'foto');
  const response = await fetch(`/api/phone-uploads/${encodeURIComponent(token)}`, {
    method: 'POST',
    headers: HEADERS,
    body,
  });
  if (!response.ok) throw await problem(response, 'Das Bild ließ sich nicht senden.');
  return ((await response.json()) as { count: number }).count;
}
