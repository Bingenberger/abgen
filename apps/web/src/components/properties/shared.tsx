import type { ReactNode } from 'react';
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
}: {
  label: string;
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
}: {
  label: string;
  value: string | null;
  options: { value: string; label: string }[];
  onChange(value: string | null): void;
  allowEmpty?: boolean;
  emptyLabel?: string;
}) {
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
  return (
    <Select
      label={label}
      value={value ?? null}
      options={PALETTE}
      onChange={(next) => onChange(next)}
      allowEmpty={allowEmpty}
      emptyLabel="ohne"
    />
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
