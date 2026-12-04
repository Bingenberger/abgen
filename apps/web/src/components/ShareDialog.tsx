import { boardUrl } from '../addresses.js';
import { backend } from '../backend/index.js';
import { useEffect, useRef, useState } from 'react';
import { api, ApiError, type ShareSummary } from '../api/client.js';
import { downloadDocument } from '../api/exportDocument.js';

export interface ShareDialogProps {
  open: boolean;
  documentId: string | null;
  onClose(): void;
  /** Vor dem Export speichern, damit die Datei den aktuellen Stand enthält. */
  onBeforeExport?: () => Promise<void>;
}

const formatDate = (value: string) =>
  new Date(value).toLocaleString('de-DE', { dateStyle: 'medium', timeStyle: 'short' });

/**
 * Teilen und Austauschen (Phase 4.4): privater Link zum Lesen und Drucken,
 * das Tafelbild und der Export als `.ablatt`.
 */
export function ShareDialog({ open, documentId, onClose, onBeforeExport }: ShareDialogProps) {
  const dialog = useRef<HTMLDialogElement | null>(null);
  const [shares, setShares] = useState<ShareSummary[]>([]);
  const [link, setLink] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const element = dialog.current;
    if (!element) return;
    if (open && !element.open) element.showModal();
    if (!open && element.open) element.close();
  }, [open]);

  useEffect(() => {
    if (!open || !documentId || !backend.capabilities.share) return;
    setLink(null);
    setError(null);
    void api
      .shares(documentId)
      .then((result) => setShares(result.shares))
      .catch(() => setShares([]));
  }, [open, documentId]);

  const create = async () => {
    if (!documentId) return;
    try {
      const result = await api.createShare(documentId);
      setLink(result.url);
      const refreshed = await api.shares(documentId);
      setShares(refreshed.shares);
    } catch (cause) {
      setError(cause instanceof ApiError ? cause.message : 'Link nicht angelegt.');
    }
  };

  const revoke = async (tokenHash: string) => {
    if (!documentId) return;
    await api.deleteShare(documentId, tokenHash).catch(() => undefined);
    setLink(null);
    const refreshed = await api.shares(documentId);
    setShares(refreshed.shares);
  };

  const exportFile = async () => {
    if (!documentId) return;
    try {
      await downloadDocument(documentId, onBeforeExport);
    } catch (cause) {
      setError(cause instanceof ApiError ? cause.message : 'Export fehlgeschlagen.');
    }
  };

  return (
    <dialog className="help-dialog" ref={dialog} onClose={onClose} aria-label="Teilen">
      <header>
        <h2>Teilen und Austauschen</h2>
        <button type="button" onClick={onClose} aria-label="Schließen">
          ×
        </button>
      </header>

      <div className="print-body">
        {error ? (
          <p className="error" role="alert">
            {error}
          </p>
        ) : null}

        {backend.capabilities.share ? (
          <>
            <h3>Privater Link</h3>
            <p className="hint">
              Wer den Link kennt, darf das Blatt ansehen und als PDF herunterladen – aber nicht
              ändern.
            </p>
            {link ? (
              <p className="share-link">
                <input readOnly value={link} aria-label="Freigabe-Link" />
                <button type="button" onClick={() => void navigator.clipboard?.writeText(link)}>
                  Kopieren
                </button>
              </p>
            ) : null}
            <button type="button" onClick={() => void create()}>
              Neuen Link anlegen
            </button>

            {shares.length > 0 ? (
              <ul className="share-list">
                {shares.map((share) => (
                  <li key={share.tokenHash}>
                    <span>
                      Angelegt am {formatDate(share.createdAt)}
                      {share.expiresAt ? ` · gültig bis ${formatDate(share.expiresAt)}` : ''}
                    </span>
                    <button type="button" onClick={() => void revoke(share.tokenHash)}>
                      Zurückziehen
                    </button>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="hint">Es gibt noch keinen Link.</p>
            )}
          </>
        ) : null}

        <h3>Tafelbild</h3>
        <p className="hint">
          Das Blatt groß an der Tafel zeigen und gemeinsam besprechen. Gedruckt wird dabei nichts.
        </p>
        {documentId ? (
          <a className="button" href={boardUrl(documentId)} target="_blank" rel="noreferrer">
            Tafelbild öffnen
          </a>
        ) : null}

        <h3>Datei</h3>
        <p className="hint">
          Die Datei <code>.ablatt</code> enthält das ganze Blatt mit allen Seiten und Bildern – zum
          Sichern oder Weitergeben. In der Übersicht über „Arbeitsblatt einlesen“ wieder öffnen.
        </p>
        <button type="button" onClick={() => void exportFile()}>
          Als .ablatt herunterladen
        </button>
      </div>

      <footer>
        <button type="button" onClick={onClose}>
          Fertig
        </button>
      </footer>
    </dialog>
  );
}
