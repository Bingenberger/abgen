import { useEffect, useRef, useState } from 'react';
import { syllables, toOverride } from '@abgen/text';
import { api, ApiError } from '../api/client.js';
import { useEditorStore } from '../state/editorStore.js';

export interface SyllableDialogProps {
  open: boolean;
  onClose(): void;
}

/**
 * „Silbentrennung korrigieren“ (Phase 5.1). Die Korrektur wird in der
 * `=`-Schreibweise notiert – entweder nur für dieses Blatt
 * (`document.language.syllableOverrides`) oder dauerhaft im persönlichen
 * Wörterbuch.
 */
export function SyllableDialog({ open, onClose }: SyllableDialogProps) {
  const dialog = useRef<HTMLDialogElement | null>(null);
  const overrides = useEditorStore((state) => state.document.language.syllableOverrides);
  const apply = useEditorStore((state) => state.apply);
  const [word, setWord] = useState('');
  const [parts, setParts] = useState('');
  const [personal, setPersonal] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState<string | null>(null);

  useEffect(() => {
    const element = dialog.current;
    if (!element) return;
    if (open && !element.open) element.showModal();
    if (!open && element.open) element.close();
    if (open) {
      setError(null);
      setSaved(null);
      void api
        .dictionary()
        .then((dictionary) => setPersonal(dictionary.syllables ?? {}))
        .catch(() => setPersonal({}));
    }
  }, [open]);

  /** Vorschlag der Regelschicht, sobald ein Wort eingetippt wird. */
  const suggest = (value: string) => {
    setWord(value);
    const trimmed = value.trim();
    setParts(trimmed ? toOverride(syllables(trimmed, { overrides, personal })) : '');
  };

  const valid = (): boolean => {
    const plain = parts.replaceAll('=', '').toLocaleLowerCase('de-DE');
    return plain.length > 0 && plain === word.trim().toLocaleLowerCase('de-DE');
  };

  const saveForDocument = () => {
    if (!valid()) {
      setError('Die Silben müssen zusammen genau das Wort ergeben.');
      return;
    }
    apply('Silbentrennung korrigieren', (draft) => {
      draft.language.syllableOverrides[word.trim()] = parts.trim();
    });
    setSaved(`„${parts.trim()}“ gilt jetzt für dieses Blatt.`);
    setError(null);
  };

  const saveForMe = async () => {
    if (!valid()) {
      setError('Die Silben müssen zusammen genau das Wort ergeben.');
      return;
    }
    const next = { ...personal, [word.trim()]: parts.trim() };
    try {
      const dictionary = await api.saveDictionary({ syllables: next });
      setPersonal(dictionary.syllables ?? next);
      setSaved(`„${parts.trim()}“ steht jetzt in Ihrem Wörterbuch.`);
      setError(null);
    } catch (cause) {
      setError(cause instanceof ApiError ? cause.message : 'Nicht gespeichert.');
    }
  };

  const removeFromDocument = (entry: string) => {
    apply('Silbentrennung zurücknehmen', (draft) => {
      delete draft.language.syllableOverrides[entry];
    });
  };

  return (
    <dialog
      className="help-dialog"
      ref={dialog}
      onClose={onClose}
      aria-label="Silbentrennung korrigieren"
    >
      <header>
        <h2>Silbentrennung korrigieren</h2>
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
            {saved}
          </p>
        ) : null}

        <p className="hint">
          Silben mit <code>=</code> trennen, zum Beispiel <code>A=mei=se</code>.
        </p>

        <label className="field">
          <span>Wort</span>
          <input aria-label="Wort" value={word} onChange={(event) => suggest(event.target.value)} />
        </label>

        <label className="field">
          <span>Silben</span>
          <input
            aria-label="Silben"
            value={parts}
            onChange={(event) => setParts(event.target.value)}
          />
        </label>

        <div className="button-row">
          <button type="button" onClick={saveForDocument}>
            Für dieses Blatt
          </button>
          <button type="button" onClick={() => void saveForMe()}>
            In mein Wörterbuch
          </button>
        </div>

        <h3>Korrekturen in diesem Blatt</h3>
        {Object.keys(overrides).length === 0 ? (
          <p className="hint">Noch keine Korrektur.</p>
        ) : (
          <ul className="share-list">
            {Object.entries(overrides).map(([entry, value]) => (
              <li key={entry}>
                <span>
                  {entry} → {value}
                </span>
                <button
                  type="button"
                  aria-label={`${entry} zurücknehmen`}
                  onClick={() => removeFromDocument(entry)}
                >
                  Zurücknehmen
                </button>
              </li>
            ))}
          </ul>
        )}

        <h3>Mein Wörterbuch</h3>
        {Object.keys(personal).length === 0 ? (
          <p className="hint">Noch kein Eintrag.</p>
        ) : (
          <p className="hint">
            {Object.entries(personal)
              .map(([entry, value]) => `${entry}: ${value}`)
              .join(' · ')}
          </p>
        )}
      </div>

      <footer>
        <button type="button" onClick={onClose}>
          Fertig
        </button>
      </footer>
    </dialog>
  );
}
