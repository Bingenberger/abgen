import { useEffect, useRef, useState } from 'react';
import { openPrintPreview } from '../api/printPreview.js';
import { layoutWarnings } from '../api/layoutCheck.js';
import { api, saveBlob, type PrintOptions } from '../api/client.js';
import { isA5 } from '@abgen/render';
import { useEditorStore } from '../state/editorStore.js';

export interface PrintDialogProps {
  open: boolean;
  documentId: string | null;
  /** Vor dem Druck speichern, damit das PDF den aktuellen Stand zeigt. */
  onBeforePrint?: () => Promise<void> | void;
  onClose(): void;
}

const DEFAULTS: PrintOptions = { mode: 'worksheet', variants: 1, reroll: false, bleed: false };

/** Druckdialog (Phase 4.2): Blattauswahl, Varianten, Würfeln und Beschnitt. */
export function PrintDialog({ open, documentId, onBeforePrint, onClose }: PrintDialogProps) {
  const dialog = useRef<HTMLDialogElement | null>(null);
  const [options, setOptions] = useState<PrintOptions>(DEFAULTS);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const jobSeed = useRef(1);
  const [warnings, setWarnings] = useState<string[]>([]);
  // „Zwei auf A4“ gibt es nur für A5-Blätter.
  const a5 = useEditorStore((state) => isA5(state.document.setup));
  const twoUp = a5 ? options.twoUp : undefined;

  useEffect(() => {
    const element = dialog.current;
    if (!element) return;
    if (open && !element.open) element.showModal();
    if (!open && element.open) element.close();
    if (open) {
      setError(null);
      setWarnings([]);
      void document.fonts.ready.then(() =>
        requestAnimationFrame(() => {
          if (element?.open) setWarnings(layoutWarnings());
        }),
      );
      jobSeed.current = Math.floor(Math.random() * 2147483646) + 1;
    }
  }, [open]);

  const patch = (next: Partial<PrintOptions>) => setOptions((current) => ({ ...current, ...next }));

  const print = async () => {
    if (!documentId) return;
    setBusy(true);
    setError(null);
    try {
      await onBeforePrint?.();
      saveBlob(
        await api.printPdf(documentId, {
          ...options,
          twoUp,
          bleed: options.bleed && !twoUp,
          ...(options.reroll ? { jobSeed: jobSeed.current } : {}),
        }),
      );
      onClose();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Das PDF ließ sich nicht erzeugen.');
    } finally {
      setBusy(false);
    }
  };

  const preview = async () => {
    if (!documentId) return;
    const params = new URLSearchParams({
      druck: documentId,
      mode: options.mode,
      variants: String(options.variants),
    });
    if (options.bleed && !twoUp) params.set('bleed', '1');
    if (twoUp) params.set('zweiAufA4', twoUp === 'duplicate' ? 'doppelt' : 'fortlaufend');
    if (options.level) params.set('niveau', options.level);
    if (options.reroll) params.set('reroll', String(jobSeed.current));
    setBusy(true);
    setError(null);
    try {
      await openPrintPreview(`/?${params.toString()}`, onBeforePrint);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Die Vorschau ließ sich nicht öffnen.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <dialog className="help-dialog" ref={dialog} onClose={onClose} aria-label="Drucken">
      <header>
        <h2>Drucken</h2>
        <button type="button" onClick={onClose} aria-label="Schließen">
          ×
        </button>
      </header>

      <div className="print-body">
        {warnings.length ? (
          <div role="status">
            <p>Bitte vor dem Drucken prüfen:</p>
            <ul>
              {warnings.map((warning) => (
                <li key={warning}>{warning}</li>
              ))}
            </ul>
          </div>
        ) : null}
        {error ? (
          <p className="error" role="alert">
            {error}
          </p>
        ) : null}

        <fieldset>
          <legend>Welche Blätter?</legend>
          {(
            [
              ['worksheet', 'Nur Arbeitsblatt'],
              ['solution', 'Nur Lösungsblatt'],
              ['both', 'Arbeitsblatt und Lösungsblatt'],
            ] as const
          ).map(([value, label]) => (
            <label key={value}>
              <input
                type="radio"
                name="druck-modus"
                value={value}
                checked={options.mode === value}
                onChange={() => patch({ mode: value })}
              />
              {label}
            </label>
          ))}
        </fieldset>

        <label className="field">
          <span>Varianten (A, B, C …)</span>
          <input
            type="number"
            min={1}
            max={26}
            value={options.variants}
            onChange={(event) =>
              patch({ variants: Math.min(26, Math.max(1, Number(event.target.value) || 1)) })
            }
          />
        </label>

        <label>
          <input
            type="checkbox"
            checked={options.reroll}
            onChange={(event) => patch({ reroll: event.target.checked })}
          />
          Aufgaben für diesen Druck neu würfeln
        </label>

        <label className="field">
          <span>Niveau-Variante</span>
          <select
            aria-label="Niveau-Variante"
            value={options.level ?? 'all'}
            onChange={(event) =>
              patch({
                level:
                  event.target.value === 'all'
                    ? undefined
                    : (event.target.value as PrintOptions['level']),
              })
            }
          >
            <option value="all">alle Felder</option>
            <option value="basic">Grundniveau ★</option>
            <option value="standard">mittleres Niveau ★★</option>
            <option value="advanced">erweitertes Niveau ★★★</option>
          </select>
        </label>

        {a5 ? (
          <label className="field">
            <span>Auf A4-Bögen</span>
            <select
              aria-label="Auf A4-Bögen"
              value={options.twoUp ?? 'single'}
              onChange={(event) =>
                patch({
                  twoUp:
                    event.target.value === 'single'
                      ? undefined
                      : (event.target.value as PrintOptions['twoUp']),
                })
              }
            >
              <option value="single">einzeln (A5)</option>
              <option value="duplicate">zwei auf A4 – jede Seite doppelt</option>
              <option value="sequential">zwei auf A4 – fortlaufend</option>
            </select>
          </label>
        ) : null}

        <label>
          <input
            type="checkbox"
            checked={options.bleed && !twoUp}
            disabled={!!twoUp}
            onChange={(event) => patch({ bleed: event.target.checked })}
          />
          Beschnittzugabe 3 mm (Profidruck)
        </label>

        <p className="hint">
          {options.variants > 1
            ? `Es entstehen ${options.variants} Blätter mit denselben Aufgabenarten, aber anderen Zahlen.`
            : options.reroll
              ? 'Neue Zahlen für diesen Druck. Vorschau und PDF verwenden dieselben Aufgaben.'
              : 'Das Blatt wird genau so gedruckt, wie es im Editor steht.'}
          {twoUp === 'duplicate'
            ? ' Jede Seite steht zweimal auf einem A4-Bogen – an den Marken halbieren.'
            : twoUp === 'sequential'
              ? ' Je zwei Seiten nacheinander auf einem A4-Bogen.'
              : ''}
        </p>
      </div>

      <footer>
        <button type="button" disabled={busy} onClick={() => void preview()}>
          Vorschau
        </button>
        <button type="button" className="primary" disabled={busy} onClick={() => void print()}>
          {busy ? 'PDF wird erzeugt …' : 'PDF erzeugen'}
        </button>
      </footer>
    </dialog>
  );
}
