import type { ReactNode } from 'react';
import { ProhibitIcon, PaletteIcon } from '@phosphor-icons/react';
import { IconChoices, type IconOption } from '../choices/IconChoices.js';
import { propertyIcon } from '../choices/propertyIcons.js';
import type { Border, Color, Item, Stroke } from '@abgen/model';
import { setItemProperty } from '../../state/actions.js';
import { NumberField } from '../NumberField.js';

/** Eigenschaft auf allen Feldern der Auswahl setzen. */
export function propertySetter<T extends Item>(items: T[]) {
  return <K extends keyof T>(key: K, value: T[K]) => {
    setItemProperty(
      items.map((item) => item.id),
      key as keyof Item,
      value as never,
    );
  };
}

export interface SectionProps<T extends Item> {
  items: T[];
  set: ReturnType<typeof propertySetter<T>>;
}

/** Gemeinsamer Wert einer Eigenschaft oder `null` bei Unterschieden. */
export function common<T>(values: T[]): T | null {
  if (values.length === 0) return null;
  const [first] = values;
  return values.every((value) => value === first) ? (first ?? null) : null;
}

export function Checkbox({
  label,
  checked,
  onChange,
  icon,
}: {
  label: string;
  icon?: ReactNode;
  checked: boolean;
  onChange(value: boolean): void;
}) {
  return (
    <label className="check">
      <input
        type="checkbox"
        checked={checked}
        onChange={(event) => onChange(event.target.checked)}
      />
      {icon ? (
        <span className="check-icon" aria-hidden="true">
          {icon}
        </span>
      ) : null}
      <span>{label}</span>
    </label>
  );
}

export function Select({
  label,
  value,
  options,
  onChange,
  allowEmpty,
  emptyLabel,
  presentation,
}: {
  label: string;
  value: string | null;
  options: IconOption[];
  onChange(value: string | null): void;
  allowEmpty?: boolean;
  emptyLabel?: string;
  presentation?: 'select' | 'choices';
}) {
  if (
    presentation === 'choices' ||
    (presentation !== 'select' &&
      options.length <= 8 &&
      label !== 'Schrift' &&
      label !== 'Textfluss weiter in')
  ) {
    const choices = options.map((option) => ({
      ...option,
      icon: option.icon ?? propertyIcon(label, option.value),
    }));
    if (allowEmpty)
      choices.unshift({ value: '', label: emptyLabel ?? 'ohne', icon: <ProhibitIcon /> });
    return (
      <IconChoices
        label={label}
        value={allowEmpty && value === null ? '' : value}
        options={choices}
        onChange={(next) => onChange(next || null)}
      />
    );
  }
  return (
    <label className="field">
      <span>{label}</span>
      <select
        aria-label={label}
        value={value ?? ''}
        onChange={(event) => onChange(event.target.value || null)}
      >
        {allowEmpty ? <option value="">{emptyLabel ?? 'ohne'}</option> : null}
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    </label>
  );
}

export const PALETTE: { value: string; label: string }[] = [
  { value: '#1a1a1a', label: 'Schwarz' },
  { value: '#6b7280', label: 'Grau' },
  { value: '#c0392b', label: 'Rot' },
  { value: '#1f5fbf', label: 'Blau' },
  { value: '#2b9e63', label: 'Grün' },
  { value: '#e0a500', label: 'Gelb' },
  { value: '#8e44ad', label: 'Violett' },
  { value: '#fdf3d3', label: 'Hellgelb' },
  { value: '#e8ecf4', label: 'Hellblau' },
  { value: '#ffffff', label: 'Weiß' },
  { value: 'solution', label: 'Lösungsfarbe' },
];

export function ColorField({
  label,
  value,
  onChange,
  allowEmpty = true,
}: {
  label: string;
  value: Color | null | undefined;
  onChange(value: Color | null): void;
  allowEmpty?: boolean;
}) {
  const selected = PALETTE.find((entry) => entry.value === value);
  const choices = [...PALETTE];
  if (value && !selected) choices.push({ value, label: 'Eigene Farbe' });
  return (
    <div className="color-choices">
      <span className="choice-label">
        {label}
        <em>{selected?.label ?? (value ? 'Eigene Farbe' : 'ohne')}</em>
      </span>
      <IconChoices
        className="swatch-choices"
        label={label}
        value={value ?? ''}
        options={[
          ...(allowEmpty ? [{ value: '', label: 'ohne', icon: <ProhibitIcon /> }] : []),
          ...choices.map((entry) => ({
            value: entry.value,
            label: entry.label,
            icon: (
              <span
                className={`color-choice-swatch ${entry.value === 'solution' ? 'is-solution' : ''}`}
                style={{ background: entry.value === 'solution' ? '#c0392b' : entry.value }}
              />
            ),
          })),
        ]}
        onChange={(next) => onChange(next || null)}
      />
      <label className="custom-color">
        <PaletteIcon size={15} aria-hidden="true" />
        <span>Eigene Farbe</span>
        <input
          type="color"
          aria-label={`${label}: eigene Farbe`}
          value={value && /^#[0-9a-f]{6}$/i.test(value) ? value : '#1a1a1a'}
          onChange={(event) => onChange(event.target.value)}
        />
      </label>
    </div>
  );
}

/** Rahmen eines Feldes (Text, Tabelle, Bild). */
export function BorderFields({
  border,
  onChange,
}: {
  border: Border | undefined;
  onChange(border: Border | undefined): void;
}) {
  const current: Border = border ?? { kind: 'none' };
  return (
    <>
      <Select
        label="Rahmen"
        value={current.kind}
        options={[
          { value: 'none', label: 'ohne' },
          { value: 'line', label: 'Linie' },
          { value: 'box', label: 'Kasten' },
          { value: 'roundBox', label: 'Kasten, abgerundet' },
          { value: 'dashed', label: 'gestrichelt' },
        ]}
        onChange={(kind) =>
          onChange(
            kind && kind !== 'none' ? { ...current, kind: kind as Border['kind'] } : undefined,
          )
        }
      />
      {current.kind !== 'none' ? (
        <div className="grid-two">
          <NumberField
            label="Stärke"
            unit="mm"
            step={0.1}
            min={0.1}
            max={3}
            value={current.weight ?? 0.3}
            onChange={(weight) => onChange({ ...current, weight })}
          />
          <ColorField
            label="Farbe"
            value={current.color ?? '#1a1a1a'}
            allowEmpty={false}
            onChange={(color) => onChange({ ...current, color: color ?? '#1a1a1a' })}
          />
        </div>
      ) : null}
    </>
  );
}

/** Linienstil für Formen und Raster. */
export function StrokeFields({
  stroke,
  onChange,
  withCaps,
}: {
  stroke: Stroke;
  onChange(stroke: Stroke): void;
  withCaps?: boolean;
}) {
  return (
    <>
      <div className="grid-two">
        <ColorField
          label="Linienfarbe"
          value={stroke.color}
          allowEmpty={false}
          onChange={(color) => onChange({ ...stroke, color: color ?? '#1a1a1a' })}
        />
        <NumberField
          label="Linienstärke"
          unit="mm"
          step={0.1}
          min={0.1}
          max={5}
          value={stroke.weight}
          onChange={(weight) => onChange({ ...stroke, weight })}
        />
      </div>
      <Select
        label="Linienart"
        value={stroke.dash ?? 'solid'}
        options={[
          { value: 'solid', label: 'durchgezogen' },
          { value: 'dashed', label: 'gestrichelt' },
          { value: 'dotted', label: 'gepunktet' },
        ]}
        onChange={(dash) => onChange({ ...stroke, dash: (dash ?? 'solid') as Stroke['dash'] })}
      />
      {withCaps ? (
        <div className="grid-two">
          <Select
            label="Anfang"
            value={stroke.startCap ?? 'none'}
            options={[
              { value: 'none', label: 'ohne' },
              { value: 'arrow', label: 'Pfeil' },
              { value: 'dot', label: 'Punkt' },
            ]}
            onChange={(cap) =>
              onChange({ ...stroke, startCap: (cap ?? 'none') as Stroke['startCap'] })
            }
          />
          <Select
            label="Ende"
            value={stroke.endCap ?? 'none'}
            options={[
              { value: 'none', label: 'ohne' },
              { value: 'arrow', label: 'Pfeil' },
              { value: 'dot', label: 'Punkt' },
            ]}
            onChange={(cap) => onChange({ ...stroke, endCap: (cap ?? 'none') as Stroke['endCap'] })}
          />
        </div>
      ) : null}
    </>
  );
}

export function Group({ title, children }: { title: string; children: ReactNode }) {
  return (
    <fieldset>
      <legend>{title}</legend>
      {children}
    </fieldset>
  );
}
