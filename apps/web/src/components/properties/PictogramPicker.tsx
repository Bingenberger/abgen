import { useRef } from 'react';
import type { PictogramItem } from '@abgen/model';
import { PICTOGRAM_PATHS } from '@abgen/render';
import { PICTOGRAM_GROUPS } from './pictograms.js';

type PictogramSymbol = PictogramItem['symbol'];

const ORDER = PICTOGRAM_GROUPS.flatMap((group) => group.symbols.map((entry) => entry.value));

/**
 * Bildraster der Piktogramme, nach Gruppen geordnet. Eine Radiogruppe „Symbol“;
 * die Pfeiltasten wandern über alle Gruppen hinweg (wie IconChoices).
 */
export function PictogramPicker({
  value,
  onChange,
}: {
  value: PictogramSymbol;
  onChange(value: PictogramSymbol): void;
}) {
  const buttons = useRef(new Map<PictogramSymbol, HTMLButtonElement>());
  const focusable = ORDER.includes(value) ? value : ORDER[0]!;

  const move = (from: PictogramSymbol, key: string): PictogramSymbol | null => {
    const index = ORDER.indexOf(from);
    if (key === 'ArrowRight' || key === 'ArrowDown') return ORDER[(index + 1) % ORDER.length]!;
    if (key === 'ArrowLeft' || key === 'ArrowUp')
      return ORDER[(index - 1 + ORDER.length) % ORDER.length]!;
    if (key === 'Home') return ORDER[0]!;
    if (key === 'End') return ORDER[ORDER.length - 1]!;
    return null;
  };

  return (
    <div className="icon-choices pictogram-picker">
      <span className="choice-label">Symbol</span>
      <div role="radiogroup" aria-label="Symbol">
        {PICTOGRAM_GROUPS.map((group) => (
          <div key={group.title} className="pictogram-group">
            <h4 className="pictogram-group-title">{group.title}</h4>
            <div className="choice-options">
              {group.symbols.map((entry) => (
                <button
                  key={entry.value}
                  type="button"
                  role="radio"
                  aria-checked={entry.value === value}
                  data-choice-value={entry.value}
                  tabIndex={entry.value === focusable ? 0 : -1}
                  title={entry.label}
                  ref={(element) => {
                    if (element) buttons.current.set(entry.value, element);
                    else buttons.current.delete(entry.value);
                  }}
                  onClick={() => onChange(entry.value)}
                  onKeyDown={(event) => {
                    const next = move(entry.value, event.key);
                    if (!next) return;
                    event.preventDefault();
                    onChange(next);
                    buttons.current.get(next)?.focus();
                  }}
                >
                  <span className="choice-icon" aria-hidden="true">
                    <svg viewBox="0 0 24 24">
                      <path
                        d={PICTOGRAM_PATHS[entry.value]}
                        fill="none"
                        stroke="currentColor"
                        strokeWidth={1.6}
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                    </svg>
                  </span>
                  <span>{entry.label}</span>
                </button>
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
