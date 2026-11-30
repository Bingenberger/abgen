import { useEffect, useRef, useState } from 'react';
import { qrMatrix } from '@abgen/render';
import { createPhoneLink, fetchPhoneImage, listPhoneImages } from '../api/phoneUploads.js';

/** Abstand der Nachfrage nach neuen Bildern. */
const POLL_MS = 2000;

/** QR-Code als SVG (Module schwarz auf weiß). */
function QrCode({ text, label }: { text: string; label: string }) {
  const matrix = qrMatrix(text);
  const size = matrix.length + 4;
  return (
    <svg viewBox={`-2 -2 ${size} ${size}`} role="img" aria-label={label} className="phone-qr">
      <rect x={-2} y={-2} width={size} height={size} fill="#fff" />
      <path
        d={matrix
          .flatMap((row, y) => row.map((dark, x) => (dark ? `M${x} ${y}h1v1h-1z` : '')))
          .join('')}
        fill="#000"
      />
    </svg>
  );
}

/**
 * QR-Code für Fotos vom Smartphone: Neue Bilder kommen alle 2 Sekunden herein
 * und werden wie hineingezogene Dateien übergeben – die Lizenz bestätigt die
 * Lehrkraft im Dialog.
 */
export function PhoneUpload({ onFiles }: { onFiles(files: File[]): void }) {
  const [token, setToken] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [received, setReceived] = useState(0);
  const seen = useRef(0);
  const deliver = useRef(onFiles);
  deliver.current = onFiles;

  useEffect(() => {
    let stopped = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const poll = async (current: string) => {
      try {
        const images = await listPhoneImages(current);
        if (stopped) return;
        if (!images) {
          setError('Der Smartphone-Link ist abgelaufen. Öffne den Dialog erneut.');
          return;
        }
        const fresh = images.filter((image) => image.index >= seen.current);
        if (fresh.length) {
          const files = await Promise.all(
            fresh.map((image) => fetchPhoneImage(current, image.index, image.mime)),
          );
          if (stopped) return;
          seen.current = images.length;
          setReceived(images.length);
          deliver.current(files);
        }
      } catch {
        // Beim nächsten Mal erneut versuchen.
      }
      if (!stopped) timer = setTimeout(() => void poll(current), POLL_MS);
    };
    createPhoneLink().then(
      (link) => {
        if (stopped) return;
        setToken(link.token);
        timer = setTimeout(() => void poll(link.token), POLL_MS);
      },
      (cause: Error) => !stopped && setError(cause.message),
    );
    return () => {
      stopped = true;
      if (timer) clearTimeout(timer);
    };
  }, []);

  const link = token ? `${window.location.origin}/handy/${token}` : null;
  return (
    <section className="phone-upload" role="group" aria-label="Vom Smartphone">
      {link ? <QrCode text={link} label="QR-Code für den Upload vom Smartphone" /> : null}
      <div>
        <h3>Vom Smartphone</h3>
        {error ? (
          <p className="error" role="alert">
            {error}
          </p>
        ) : link ? (
          <>
            <p className="hint">
              QR-Code mit dem Smartphone scannen und Fotos aufnehmen oder auswählen. Sie erscheinen
              hier – der Link gilt 15 Minuten.
            </p>
            <a href={link} target="_blank" rel="noreferrer">
              Upload-Seite öffnen
            </a>
            {received ? (
              <p className="hint" role="status">
                {received === 1 ? '1 Bild angekommen' : `${received} Bilder angekommen`}
              </p>
            ) : null}
          </>
        ) : (
          <p className="hint">Link wird angelegt …</p>
        )}
      </div>
    </section>
  );
}
