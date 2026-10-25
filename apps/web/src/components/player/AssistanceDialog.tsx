import { useEffect, useRef, useState } from 'react';
import { usePlayerStore } from '../../state/playerStore.js';
import { NumberField } from '../NumberField.js';

/**
 * Assistenz-Einstellungen (Phase 7.3). Sie sind mit einer PIN geschützt,
 * damit die Kinder sie nicht versehentlich ändern. Die PIN steht lokal im
 * Browser; sie schützt vor Verstellen, nicht vor Einbruch.
 */

const PIN_KEY = 'abgen.play.pin';
const DEFAULT_PIN = '2468';

export function assistancePin(): string {
  try {
    return localStorage.getItem(PIN_KEY) ?? DEFAULT_PIN;
  } catch {
    return DEFAULT_PIN;
  }
}

export function AssistanceDialog({ open, onClose }: { open: boolean; onClose(): void }) {
  const dialog = useRef<HTMLDialogElement | null>(null);
  const settings = usePlayerStore((state) => state.settings);
  const setSettings = usePlayerStore((state) => state.setSettings);
  const [unlocked, setUnlocked] = useState(false);
  const [pin, setPin] = useState('');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const element = dialog.current;
    if (!element) return;
    if (open && !element.open) element.showModal();
    if (!open && element.open) element.close();
    if (open) {
      setUnlocked(false);
      setPin('');
      setError(null);
    }
  }, [open]);

  const unlock = () => {
    if (pin.trim() === assistancePin()) {
      setUnlocked(true);
      setError(null);
      return;
    }
    setError('Die PIN stimmt nicht.');
  };

  return (
    <dialog className="help-dialog" ref={dialog} onClose={onClose} aria-label="Einstellungen">
      <header>
        <h2>Einstellungen</h2>
        <button type="button" onClick={onClose} aria-label="Schließen">
          ×
        </button>
      </header>

      <div className="print-body">
        {unlocked ? (
          <>
            <label className="check">
              <input
                type="checkbox"
                checked={settings.bigDragItems}
                onChange={(event) => setSettings({ bigDragItems: event.target.checked })}
              />
              <span>Größere Lösungskärtchen</span>
            </label>
            <label className="check">
              <input
                type="checkbox"
                checked={settings.sortedSolutions}
                onChange={(event) => setSettings({ sortedSolutions: event.target.checked })}
              />
              <span>Lösungen sortieren</span>
            </label>
            <label className="check">
              <input
                type="checkbox"
                checked={settings.groupedSolutions}
                onChange={(event) => setSettings({ groupedSolutions: event.target.checked })}
              />
              <span>Gleiche Lösungen zusammenfassen</span>
            </label>
            <label className="check">
              <input
                type="checkbox"
                checked={settings.onlyValidSolutions}
                onChange={(event) => setSettings({ onlyValidSolutions: event.target.checked })}
              />
              <span>Nur noch gebrauchte Lösungen zeigen</span>
            </label>
            <label className="check">
              <input
                type="checkbox"
                checked={settings.readAloud}
                onChange={(event) => setSettings({ readAloud: event.target.checked })}
              />
              <span>Vorlesen erlauben</span>
            </label>
            <label className="check">
              <input
                type="checkbox"
                checked={settings.reward}
                onChange={(event) => setSettings({ reward: event.target.checked })}
              />
              <span>Belohnung zeigen</span>
            </label>
            <NumberField
              label="Versuche je Lösung"
              step={1}
              min={0}
              max={10}
              value={settings.maxAttempts}
              onChange={(maxAttempts) => setSettings({ maxAttempts: Math.round(maxAttempts) })}
            />
            <p className="hint">0 bedeutet: so oft wie nötig.</p>
          </>
        ) : (
          <>
            <p className="hint">Diese Einstellungen gehören der Lehrkraft.</p>
            {error ? (
              <p className="error" role="alert">
                {error}
              </p>
            ) : null}
            <label className="field">
              <span>PIN</span>
              <input
                type="password"
                inputMode="numeric"
                aria-label="PIN"
                value={pin}
                onChange={(event) => setPin(event.target.value)}
              />
            </label>
            <button type="button" onClick={unlock}>
              Weiter
            </button>
          </>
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
