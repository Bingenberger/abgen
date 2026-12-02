import { useEffect, useRef, useState } from 'react';

export interface NumberFieldProps {
  label: string;
  value: number | null;
  /** Einheit zur Anzeige, z. B. „mm“. */
  unit?: string;
  step?: number;
  min?: number;
  max?: number;
  disabled?: boolean;
  /** Erst beim Verlassen oder mit Enter übernehmen (nicht bei jedem Tastendruck). */
  commitOnBlur?: boolean;
  onChange(value: number): void;
}

/**
 * Zahlenfeld für Maße: übernimmt Änderungen beim Tippen und reagiert auf das
 * Mausrad über dem Feld (Phase 1.6). Anzeige mit Komma, Eingabe beides.
 */
export function NumberField({
  label,
  value,
  unit,
  step = 0.1,
  min,
  max,
  disabled,
  commitOnBlur,
  onChange,
}: NumberFieldProps) {
  const [text, setText] = useState(format(value));
  const [shown, setShown] = useState(value);
  const input = useRef<HTMLInputElement | null>(null);

  // Neuer Wert von außen (anderes Feld gewählt, Ziehen …): sofort im selben
  // Durchlauf übernehmen. Mit einem Effekt stünde einen Moment lang der alte
  // Wert im Feld, und schnelles Tippen hinge sich an ihn an („7025“).
  if (value !== shown) {
    setShown(value);
    setText(format(value));
  }

  // Mausrad über dem Feld ändert den Wert (Phase 1.6). Der Zuhörer wird von
  // Hand registriert, damit das Scrollen des Panels unterbunden werden kann.
  useEffect(() => {
    const element = input.current;
    if (!element || disabled || value === null) return;
    const onWheel = (event: WheelEvent) => {
      event.preventDefault();
      const direction = event.deltaY < 0 ? 1 : -1;
      const factor = event.shiftKey ? 10 : 1;
      onChange(clamp(round1(value + direction * step * factor), min, max));
    };
    element.addEventListener('wheel', onWheel, { passive: false });
    return () => element.removeEventListener('wheel', onWheel);
  }, [disabled, max, min, onChange, step, value]);

  const parse = (raw: string) => Number.parseFloat(raw.replace(',', '.'));
  /** Übernehmen, auf den erlaubten Bereich begrenzt; das Feld zeigt danach den echten Wert. */
  const apply = (raw: string) => {
    const parsed = parse(raw);
    if (Number.isFinite(parsed)) {
      const next = clamp(parsed, min, max);
      if (next !== value) onChange(next);
      setText(format(next));
    } else {
      setText(format(value));
    }
  };
  const commit = (raw: string) => {
    setText(raw);
    if (commitOnBlur) return;
    // Beim Tippen nur Werte im Bereich übernehmen: „1“ auf dem Weg zu „80“ ist
    // kein Wunsch nach dem Minimum. Den Rest begrenzt das Verlassen des Felds.
    const parsed = parse(raw);
    if (!Number.isFinite(parsed)) return;
    const next = round1(parsed);
    if (next !== clamp(next, min, max)) return;
    if (next !== value) onChange(next);
  };

  return (
    <label className="number-field">
      <span>{label}</span>
      <span className="number-input">
        <input
          ref={input}
          type="text"
          inputMode="decimal"
          value={text}
          disabled={disabled}
          onChange={(event) => commit(event.target.value)}
          onBlur={() => apply(text)}
          onKeyDown={(event) => {
            if (event.key === 'Enter') apply(event.currentTarget.value);
          }}
          aria-label={unit ? `${label} in ${unit}` : label}
        />
        {unit ? <em>{unit}</em> : null}
      </span>
    </label>
  );
}

function format(value: number | null): string {
  if (value === null) return '';
  return String(round1(value)).replace('.', ',');
}

function clamp(value: number, min?: number, max?: number): number {
  let result = round1(value);
  if (min !== undefined) result = Math.max(min, result);
  if (max !== undefined) result = Math.min(max, result);
  return result;
}

function round1(value: number): number {
  return Math.round(value * 10) / 10;
}
