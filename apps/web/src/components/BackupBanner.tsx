import { DownloadSimpleIcon, HardDrivesIcon, UploadSimpleIcon } from '@phosphor-icons/react';
import { useEffect, useRef, useState } from 'react';
import { saveBlob } from '../api/client.js';
import type { BackupAccess, BackupDue } from '../backend/types.js';

export interface BackupBannerProps {
  backup: BackupAccess;
  /** Nach dem Einlesen: Liste neu laden. */
  onRestored(): void;
}

const plural = (count: number, one: string, many: string) => `${count} ${count === 1 ? one : many}`;

/**
 * HTML-Fassung: Die Blätter liegen nur in diesem Browser. Die Leiste sagt das, bietet
 * Sichern und Einlesen an und erinnert, wenn die letzte Sicherung zu alt ist.
 */
export function BackupBanner({ backup, onRestored }: BackupBannerProps) {
  const [due, setDue] = useState<BackupDue>(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const fileInput = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    let active = true;
    void backup
      .due()
      .then((value) => {
        if (active) setDue(value);
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, [backup]);

  const write = async () => {
    setBusy(true);
    setError(null);
    try {
      saveBlob(await backup.write());
      setDue(false);
      setMessage('Sicherung gespeichert. Bewahre die Datei gut auf.');
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Die Sicherung ist fehlgeschlagen.');
    } finally {
      setBusy(false);
    }
  };

  const read = async (file: File | undefined) => {
    if (!file) return;
    setBusy(true);
    setError(null);
    try {
      const result = await backup.read(file);
      setMessage(
        `${plural(result.documents, 'Blatt', 'Blätter')} und ${plural(
          result.templates,
          'Vorlage',
          'Vorlagen',
        )} eingelesen.${result.skipped > 0 ? ` ${result.skipped} beschädigt und übersprungen.` : ''}`,
      );
      onRestored();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Die Sicherung ließ sich nicht einlesen.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className={`backup-banner${due ? ' is-due' : ''}`} aria-label="Sicherung">
      <HardDrivesIcon size={22} aria-hidden="true" />
      <p>
        Deine Blätter liegen nur in diesem Browser. Sichere sie regelmäßig.
        {due === 'stale' ? <strong> Letzte Sicherung vor über 14 Tagen.</strong> : null}
        {due === 'never' ? <strong> Noch nicht gesichert.</strong> : null}
      </p>
      <button type="button" disabled={busy} onClick={() => void write()}>
        <DownloadSimpleIcon size={18} aria-hidden="true" />
        Alle Blätter sichern
      </button>
      <button type="button" disabled={busy} onClick={() => fileInput.current?.click()}>
        <UploadSimpleIcon size={18} aria-hidden="true" />
        Sicherung einlesen
      </button>
      <input
        ref={fileInput}
        type="file"
        accept=".zip,application/zip"
        aria-label="Sicherung einlesen"
        hidden
        onChange={(event) => {
          void read(event.target.files?.[0]);
          event.target.value = '';
        }}
      />
      {message ? (
        <p className="backup-message" role="status">
          {message}
        </p>
      ) : null}
      {error ? (
        <p className="error" role="alert">
          {error}
        </p>
      ) : null}
    </section>
  );
}
