import { useEffect, useRef, useState } from 'react';
import { api, ApiError, type TemplateSummary } from '../../api/client.js';
import { insertTemplatePages } from '../../state/documentActions.js';
import { useSelectionStore } from '../../state/selectionStore.js';

/** „Vorlage einfügen“: die Seiten einer Vorlage hinter die aktuelle Seite setzen. */
export function TemplatePicker({ open, onClose }: { open: boolean; onClose(): void }) {
  const dialog = useRef<HTMLDialogElement | null>(null);
  const [templates, setTemplates] = useState<TemplateSummary[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const element = dialog.current;
    if (!element) return;
    if (open && !element.open) element.showModal();
    if (!open && element.open) element.close();
  }, [open]);

  useEffect(() => {
    if (!open) return;
    setError(null);
    api
      .templates()
      .then((result) => setTemplates(result.templates))
      .catch(() => setError('Die Vorlagen ließen sich nicht laden.'));
  }, [open]);

  const choose = async (template: TemplateSummary) => {
    setBusy(true);
    setError(null);
    try {
      const { document } = await api.templateDocument(template.id);
      insertTemplatePages(document, useSelectionStore.getState().pageIndex);
      onClose();
    } catch (cause) {
      setError(cause instanceof ApiError ? cause.message : 'Die Vorlage ließ sich nicht einfügen.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <dialog
      ref={dialog}
      className="help-dialog template-picker"
      aria-label="Vorlage einfügen"
      onClose={onClose}
    >
      <header>
        <h2>Vorlage einfügen</h2>
        <button type="button" onClick={onClose} aria-label="Schließen">
          ×
        </button>
      </header>
      <p className="hint">Die Seiten der Vorlage kommen hinter die aktuelle Seite.</p>
      {error ? (
        <p className="error" role="alert">
          {error}
        </p>
      ) : null}
      {templates === null && !error ? <p className="hint">Wird geladen …</p> : null}
      <ul className="document-grid">
        {(templates ?? []).map((template) => (
          <li key={template.id}>
            <button
              type="button"
              className="document-card"
              disabled={busy}
              onClick={() => void choose(template)}
              aria-label={`${template.title} einfügen`}
            >
              <span
                className="document-preview"
                /* Das Vorschaubild erzeugt der Server aus dem Dokumentmodell. */
                dangerouslySetInnerHTML={{ __html: template.preview }}
              />
              <strong>{template.title}</strong>
              <span className="document-meta">{template.category}</span>
            </button>
          </li>
        ))}
      </ul>
    </dialog>
  );
}
