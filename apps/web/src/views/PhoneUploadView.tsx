import { useEffect, useState } from 'react';
import { phoneLinkStatus, sendPhoneImage } from '../api/phoneUploads.js';

/** Längste Seite der gesendeten Fotos. */
const MAX_SIDE = 2000;

/** Foto vor dem Senden verkleinern (JPEG); kleine Bilder bleiben, wie sie sind. */
async function shrink(file: File): Promise<Blob> {
  const bitmap = await createImageBitmap(file).catch(() => null);
  if (!bitmap) return file;
  const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height));
  if (scale === 1 && file.size < 3 * 1024 * 1024) return file;
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  canvas.getContext('2d')!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  return new Promise((resolve) =>
    canvas.toBlob((blob) => resolve(blob ?? file), 'image/jpeg', 0.88),
  );
}

/**
 * Upload-Seite fürs Smartphone (`/handy/<Token>`): ohne Anmeldung, nur mit dem
 * Link aus dem QR-Code. Fotos aufnehmen oder auswählen, sie landen im Dialog
 * „Bild einfügen“ am Rechner.
 */
export function PhoneUploadView({ token }: { token: string }) {
  const [state, setState] = useState<'pruefen' | 'bereit' | 'abgelaufen'>('pruefen');
  const [sent, setSent] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    void phoneLinkStatus(token).then((status) => {
      setState(status ? 'bereit' : 'abgelaufen');
      if (status) setSent(status.count);
    });
  }, [token]);

  const send = async (files: FileList | null) => {
    if (!files?.length) return;
    setBusy(true);
    setError(null);
    try {
      for (const file of files) setSent(await sendPhoneImage(token, await shrink(file)));
    } catch (cause) {
      const message = cause instanceof Error ? cause.message : 'Senden fehlgeschlagen.';
      if (/abgelaufen/.test(message)) setState('abgelaufen');
      else setError(message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <main className="phone-page">
      <h1>Fotos an abgen senden</h1>
      {state === 'abgelaufen' ? (
        <p className="error" role="alert">
          Dieser Link ist abgelaufen. Öffne am Rechner „Bild einfügen“ erneut und scanne den neuen
          QR-Code.
        </p>
      ) : state === 'pruefen' ? (
        <p className="hint">Einen Moment …</p>
      ) : (
        <>
          <label className="phone-pick">
            <span>Foto aufnehmen oder auswählen</span>
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp"
              multiple
              disabled={busy}
              onChange={(event) => {
                void send(event.target.files);
                event.target.value = '';
              }}
            />
          </label>
          {busy ? <p className="hint">Wird gesendet …</p> : null}
          {sent ? (
            <p className="hint" role="status">
              {sent === 1 ? '1 Bild gesendet' : `${sent} Bilder gesendet`} – am Rechner erscheinen
              sie im Dialog „Bild einfügen“.
            </p>
          ) : null}
          {error ? (
            <p className="error" role="alert">
              {error}
            </p>
          ) : null}
        </>
      )}
    </main>
  );
}
