import { DownloadSimpleIcon } from '@phosphor-icons/react';
import { useState } from 'react';
import { saveBlob } from '../api/client.js';

/**
 * Anleitung für KI-Assistenten herunterladen (docs/ki-anleitung.md). Sie wird erst beim Klick
 * geladen (eigener Teil des Builds, in der HTML-Fassung eingebettet).
 */
export function GuideDownload() {
  const [error, setError] = useState<string | null>(null);

  const download = async () => {
    setError(null);
    try {
      const { default: text } = await import('../../../../docs/ki-anleitung.md?raw');
      saveBlob({
        blob: new Blob([text], { type: 'text/markdown;charset=utf-8' }),
        fileName: 'abgen-ki-anleitung.md',
      });
    } catch {
      setError('Die Anleitung ließ sich nicht laden.');
    }
  };

  return (
    <>
      <button type="button" onClick={() => void download()}>
        <DownloadSimpleIcon size={18} aria-hidden="true" />
        Anleitung herunterladen
      </button>
      {error ? (
        <span className="error" role="alert">
          {error}
        </span>
      ) : null}
    </>
  );
}
