import { useEffect, useRef, useState } from 'react';
import { qrMatrix } from '@abgen/render';
import {
  api,
  ApiError,
  saveBlob,
  type PlayCode,
  type ShareSummary,
  type SubmissionSummary,
} from '../api/client.js';

export interface ShareDialogProps {
  open: boolean;
  documentId: string | null;
  onClose(): void;
}

const formatDate = (value: string) =>
  new Date(value).toLocaleString('de-DE', { dateStyle: 'medium', timeStyle: 'short' });

/**
 * Teilen und Austauschen (Phase 4.4): privater Link zum Lesen und Drucken,
 * dazu der Export als `.ablatt`.
 */
export function ShareDialog({ open, documentId, onClose }: ShareDialogProps) {
  const dialog = useRef<HTMLDialogElement | null>(null);
  const [shares, setShares] = useState<ShareSummary[]>([]);
  const [codes, setCodes] = useState<PlayCode[]>([]);
  const [collect, setCollect] = useState(false);
  const [submissions, setSubmissions] = useState<SubmissionSummary[]>([]);
  const [link, setLink] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const element = dialog.current;
    if (!element) return;
    if (open && !element.open) element.showModal();
    if (!open && element.open) element.close();
  }, [open]);

  useEffect(() => {
    if (!open || !documentId) return;
    setLink(null);
    setError(null);
    void api
      .shares(documentId)
      .then((result) => setShares(result.shares))
      .catch(() => setShares([]));
    void api
      .playCodes(documentId)
      .then((result) => setCodes(result.codes))
      .catch(() => setCodes([]));
    void api
      .submissions(documentId)
      .then((result) => setSubmissions(result.submissions))
      .catch(() => setSubmissions([]));
  }, [open, documentId]);

  const createCode = async () => {
    if (!documentId) return;
    try {
      await api.createPlayCode(documentId, collect);
      setCodes((await api.playCodes(documentId)).codes);
    } catch (cause) {
      setError(cause instanceof ApiError ? cause.message : 'Code nicht angelegt.');
    }
  };

  const removeCode = async (code: string) => {
    if (!documentId) return;
    await api.deletePlayCode(code).catch(() => undefined);
    setCodes((await api.playCodes(documentId)).codes);
  };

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
      saveBlob(await api.exportDocument(documentId));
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

        <h3>Privater Link</h3>
        <p className="hint">
          Wer den Link kennt, darf das Blatt ansehen und als PDF herunterladen – aber nicht ändern.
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

        <h3>Digitales Arbeitsblatt</h3>
        <p className="hint">
          Mit dem Kurzcode lösen die Kinder das Blatt am Gerät – ohne Konto, unter
          <code> /play/&lt;Code&gt;</code>.
        </p>
        <label className="check">
          <input
            type="checkbox"
            checked={collect}
            onChange={(event) => setCollect(event.target.checked)}
          />
          <span>Ergebnisse sammeln (pseudonym)</span>
        </label>
        <button type="button" onClick={() => void createCode()}>
          Kurzcode anlegen
        </button>

        {codes.length > 0 ? (
          <ul className="share-list play-codes">
            {codes.map((entry) => (
              <li key={entry.code}>
                <span className="play-code">{entry.code}</span>
                <QrCode content={`${window.location.origin}/play/${entry.code}`} />
                <span>{entry.collectResults ? 'mit Rückmeldung' : 'ohne Rückmeldung'}</span>
                <span className="play-links">
                  <a href={`/play/${entry.code}`} target="_blank" rel="noreferrer">
                    Öffnen
                  </a>
                  <a href={`/board/${documentId ?? ''}`} target="_blank" rel="noreferrer">
                    Tafelbild
                  </a>
                </span>
                <button type="button" onClick={() => void removeCode(entry.code)}>
                  Zurückziehen
                </button>
              </li>
            ))}
          </ul>
        ) : (
          <p className="hint">Noch kein Kurzcode.</p>
        )}

        {submissions.length > 0 ? (
          <>
            <h3>Rückmeldungen</h3>
            <ul className="share-list">
              {submissions.map((entry) => (
                <li key={entry.pseudonymId}>
                  <span>
                    {entry.pseudonymId} · {entry.completed ? 'fertig' : 'in Arbeit'} ·{' '}
                    {entry.total !== null && entry.total !== undefined
                      ? `${entry.correct} von ${entry.total} richtig`
                      : `${Object.keys(entry.answers).length} Antworten (ältere Fassung)`}
                  </span>
                  <details>
                    <summary>Antworten ansehen</summary>
                    <p>
                      Fassung {entry.documentRevision}
                      {entry.completedAt ? ` · Abgeschlossen ${formatDate(entry.completedAt)}` : ''}
                    </p>
                    <ul>
                      {entry.details?.map((detail, index) => (
                        <li key={index}>
                          Seite {detail.page} · {detail.label}:{' '}
                          {String(detail.answer) || 'noch leer'} ·{' '}
                          {detail.correct ? 'richtig' : 'noch nicht richtig'} · {detail.attempts}{' '}
                          Fehlversuche
                        </li>
                      ))}
                    </ul>
                  </details>
                </li>
              ))}
            </ul>
          </>
        ) : null}

        <h3>Datei</h3>
        <p className="hint">
          Die Datei <code>.ablatt</code> enthält das Blatt und seine Bilder – zum Weitergeben an
          andere Schulen.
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

/** Kleiner QR-Code für den Kurzcode (Phase 7.5). */
function QrCode({ content }: { content: string }) {
  const matrix = qrMatrix(content);
  const size = matrix.length;
  return (
    <svg
      className="play-qr"
      viewBox={`0 0 ${size} ${size}`}
      role="img"
      aria-label={`QR-Code für ${content}`}
    >
      <rect width={size} height={size} fill="#fff" />
      {matrix.flatMap((row, rowIndex) =>
        row.map((dark, colIndex) =>
          dark ? (
            <rect
              key={`${rowIndex}-${colIndex}`}
              x={colIndex}
              y={rowIndex}
              width={1}
              height={1}
              fill="#1a1a1a"
            />
          ) : null,
        ),
      )}
    </svg>
  );
}
