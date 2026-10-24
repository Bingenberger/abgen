import { useEffect, useRef, useState } from 'react';
import type { WorksheetDocument } from '@abgen/model';
import { api, ApiError } from '../api/client.js';

export interface TemplateDialogProps {
  open: boolean;
  document: WorksheetDocument;
  onClose(): void;
}

const CATEGORIES = [
  'Mathematik',
  'Deutsch',
  'Sachunterricht',
  'Organisation',
  'Spiele',
  'Allgemein',
];

/** Das aktuelle Blatt als Vorlage ablegen (Phase 4.3). */
export function TemplateDialog({ open, document: document_, onClose }: TemplateDialogProps) {
  const dialog = useRef<HTMLDialogElement | null>(null);
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState(CATEGORIES[0]!);
  const [scope, setScope] = useState<'private' | 'school'>('private');
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState<string | null>(null);

  useEffect(() => {
    const element = dialog.current;
    if (!element) return;
    if (open && !element.open) element.showModal();
    if (!open && element.open) element.close();
    if (open) {
      setTitle(document_.meta.title);
      setError(null);
      setSaved(null);
    }
  }, [open, document_.meta.title]);

  const save = async () => {
    try {
      const result = await api.saveTemplate({ title, category, scope, document: document_ });
      setSaved(result.title);
      setError(null);
    } catch (cause) {
      setError(cause instanceof ApiError ? cause.message : 'Vorlage nicht gespeichert.');
    }
  };

  return (
    <dialog
      className="help-dialog"
      ref={dialog}
      onClose={onClose}
      aria-label="Als Vorlage speichern"
    >
      <header>
        <h2>Als Vorlage speichern</h2>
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
        {saved ? (
          <p className="hint" role="status">
            „{saved}“ steht jetzt bei den Vorlagen.
          </p>
        ) : null}

        <label className="field">
          <span>Name der Vorlage</span>
          <input value={title} onChange={(event) => setTitle(event.target.value)} />
        </label>

        <label className="field">
          <span>Kategorie</span>
          <select value={category} onChange={(event) => setCategory(event.target.value)}>
            {CATEGORIES.map((entry) => (
              <option key={entry} value={entry}>
                {entry}
              </option>
            ))}
          </select>
        </label>

        <fieldset>
          <legend>Wer darf sie nutzen?</legend>
          <label>
            <input
              type="radio"
              name="vorlage-bereich"
              checked={scope === 'private'}
              onChange={() => setScope('private')}
            />
            Nur ich
          </label>
          <label>
            <input
              type="radio"
              name="vorlage-bereich"
              checked={scope === 'school'}
              onChange={() => setScope('school')}
            />
            Die ganze Schule
          </label>
        </fieldset>
      </div>

      <footer>
        <button type="button" onClick={onClose}>
          Fertig
        </button>
        <button
          type="button"
          className="primary"
          disabled={title.trim().length === 0}
          onClick={() => void save()}
        >
          Vorlage speichern
        </button>
      </footer>
    </dialog>
  );
}
