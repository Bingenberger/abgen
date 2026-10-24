import { useState } from 'react';
import { api, ApiError, saveBlob } from '../api/client.js';
import { PrintView } from './PrintView.js';

export interface ShareViewProps {
  documentId: string;
  token: string;
}

/**
 * Geteiltes Blatt (Phase 4.4): lesen und als PDF herunterladen, ohne Konto.
 * Geändert werden kann daran nichts.
 */
export function ShareView({ documentId, token }: ShareViewProps) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const download = async (mode: 'worksheet' | 'solution') => {
    setBusy(true);
    setError(null);
    try {
      saveBlob(
        await api.printPdf(documentId, { mode, variants: 1, reroll: false, bleed: false }, token),
      );
    } catch (cause) {
      setError(cause instanceof ApiError ? cause.message : 'Das PDF ließ sich nicht erzeugen.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="share-view" data-testid="freigabe">
      <header className="share-bar">
        <p>Dieses Arbeitsblatt wurde mit Ihnen geteilt.</p>
        <span>
          <button type="button" disabled={busy} onClick={() => void download('worksheet')}>
            Arbeitsblatt als PDF
          </button>
          <button type="button" disabled={busy} onClick={() => void download('solution')}>
            Lösungsblatt als PDF
          </button>
        </span>
      </header>
      {error ? (
        <p className="error" role="alert">
          {error}
        </p>
      ) : null}
      <PrintView documentId={documentId} token={token} />
    </div>
  );
}
