import { useEffect, useRef, useState } from 'react';
import { api, ApiError, type RevisionSummary } from '../api/client.js';
import { useEditorStore } from '../state/editorStore.js';
import { settlePendingTexts } from '../state/settle.js';

export interface RevisionDialogProps {
  open: boolean;
  documentId: string | null;
  onClose(): void;
}

const formatDate = (value: string) =>
  new Date(value).toLocaleString('de-DE', { dateStyle: 'medium', timeStyle: 'medium' });

/** Revisionen anzeigen und auf eine frühere Fassung zurückspringen (Phase 1.7). */
export function RevisionDialog({ open, documentId, onClose }: RevisionDialogProps) {
  const dialog = useRef<HTMLDialogElement | null>(null);
  const [revisions, setRevisions] = useState<RevisionSummary[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const element = dialog.current;
    if (!element) return;
    if (open && !element.open) element.showModal();
    if (!open && element.open) element.close();
  }, [open]);

  useEffect(() => {
    if (!open || !documentId) return;
    setRevisions(null);
    void api
      .revisions(documentId)
      .then((result) => setRevisions(result.revisions))
      .catch((cause: unknown) =>
        setError(cause instanceof ApiError ? cause.message : 'Fassungen nicht abrufbar.'),
      );
  }, [documentId, open]);

  const restore = async (revision: number) => {
    if (!documentId) return;
    try {
      const result = await api.restoreRevision(documentId, revision);
      const settled = await settlePendingTexts(result.document);
      useEditorStore.getState().load(settled, documentId);
      useEditorStore.getState().markSaved(documentId);
      // Eingemessene Texte (umgewandelte Lineaturen) einmal nachspeichern.
      if (settled !== result.document) useEditorStore.setState({ dirty: true });
      onClose();
    } catch (cause) {
      setError(cause instanceof ApiError ? cause.message : 'Rücksprung fehlgeschlagen.');
    }
  };

  return (
    <dialog className="help-dialog" ref={dialog} onClose={onClose} aria-label="Fassungen">
      <header>
        <h2>Fassungen</h2>
        <button type="button" onClick={onClose} aria-label="Schließen">
          ×
        </button>
      </header>
      <div className="revision-body">
        {error ? (
          <p className="error" role="alert">
            {error}
          </p>
        ) : null}
        {revisions === null && !error ? <p className="hint">Wird geladen …</p> : null}
        <ul className="revision-list">
          {(revisions ?? []).map((entry, index) => (
            <li key={entry.revision}>
              <span>
                <strong>Fassung {entry.revision}</strong>
                {index === 0 ? ' · aktuell' : ''}
                <em>{formatDate(entry.createdAt)}</em>
              </span>
              <button
                type="button"
                disabled={index === 0}
                onClick={() => void restore(entry.revision)}
              >
                Zurückspringen
              </button>
            </li>
          ))}
        </ul>
      </div>
    </dialog>
  );
}
