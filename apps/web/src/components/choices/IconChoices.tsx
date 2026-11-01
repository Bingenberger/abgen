import { useRef, type ReactNode } from 'react';

export interface IconOption {
  value: string;
  label: string;
  icon?: ReactNode;
}

/** A visible, labelled radio group with the same keyboard behaviour as native radios. */
export function IconChoices({
  label,
  value,
  options,
  onChange,
  className = '',
}: {
  label: string;
  value: string | null;
  options: IconOption[];
  onChange(value: string): void;
  className?: string;
}) {
  const buttons = useRef<(HTMLButtonElement | null)[]>([]);
  const selected = options.findIndex((option) => option.value === value);
  return (
    <div className={`icon-choices ${className}`}>
      <span className="choice-label">{label}</span>
      <div className="choice-options" role="radiogroup" aria-label={label}>
        {options.map((option, index) => (
          <button
            key={option.value}
            type="button"
            role="radio"
            ref={(element) => {
              buttons.current[index] = element;
            }}
            aria-checked={option.value === value}
            data-choice-value={option.value}
            tabIndex={index === (selected < 0 ? 0 : selected) ? 0 : -1}
            title={option.label}
            onClick={() => onChange(option.value)}
            onKeyDown={(event) => {
              let next: number;
              if (event.key === 'ArrowRight' || event.key === 'ArrowDown')
                next = (index + 1) % options.length;
              else if (event.key === 'ArrowLeft' || event.key === 'ArrowUp')
                next = (index - 1 + options.length) % options.length;
              else if (event.key === 'Home') next = 0;
              else if (event.key === 'End') next = options.length - 1;
              else return;
              event.preventDefault();
              onChange(options[next]!.value);
              buttons.current[next]?.focus();
            }}
          >
            {option.icon ? (
              <span className="choice-icon" aria-hidden="true">
                {option.icon}
              </span>
            ) : null}
            <span>{option.label}</span>
          </button>
        ))}
      </div>
      {value === null ? <span className="choice-mixed">Mehrere Werte ausgewählt</span> : null}
    </div>
  );
}
