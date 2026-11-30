import type { Differentiation, Item, PictogramItem, QrItem } from '@abgen/model';
import { setItemProperty } from '../../state/actions.js';
import { Checkbox, Select } from './shared.js';

/** Einstellungen des QR-Codes (Phase 7.4), des Piktogramms und des Tafel-Verhaltens. */

export function QrProperties({ item }: { item: QrItem }) {
  return (
    <label className="field">
      <span>Inhalt (Adresse oder Text)</span>
      <input
        aria-label="Inhalt"
        value={item.content}
        onChange={(event) =>
          setItemProperty([item.id], 'content' as keyof Item, event.target.value as never)
        }
      />
    </label>
  );
}

/** Symbole für Arbeitsaufträge (Phase 8.2). */
const PICTOGRAMS: { value: PictogramItem['symbol']; label: string }[] = [
  { value: 'cut', label: 'Ausschneiden' },
  { value: 'glue', label: 'Aufkleben' },
  { value: 'paint', label: 'Anmalen' },
  { value: 'read', label: 'Lesen' },
  { value: 'write', label: 'Schreiben' },
  { value: 'listen', label: 'Zuhören' },
  { value: 'speak', label: 'Sprechen' },
  { value: 'partner', label: 'Partnerarbeit' },
  { value: 'group', label: 'Gruppenarbeit' },
  { value: 'think', label: 'Nachdenken' },
  { value: 'check', label: 'Kontrollieren' },
  { value: 'computer', label: 'Am Gerät' },
];

export function PictogramProperties({ item }: { item: PictogramItem }) {
  const set = <K extends keyof PictogramItem>(key: K, value: PictogramItem[K]) => {
    setItemProperty([item.id], key as keyof Item, value as never);
  };

  return (
    <>
      <Select
        label="Symbol"
        presentation="choices"
        value={item.symbol}
        options={PICTOGRAMS.map((entry) => ({ value: entry.value, label: entry.label }))}
        onChange={(symbol) => {
          const next = (symbol ?? 'cut') as PictogramItem['symbol'];
          set('symbol', next);
          // Beschriftung mitziehen, solange sie der Vorgabe entspricht.
          const label = PICTOGRAMS.find((entry) => entry.value === next)?.label;
          if (label && PICTOGRAMS.some((entry) => entry.label === item.label)) {
            set('label', label);
          }
        }}
      />
      <label className="field">
        <span>Beschriftung</span>
        <input
          aria-label="Beschriftung"
          value={item.label ?? ''}
          onChange={(event) => set('label', event.target.value)}
        />
      </label>
    </>
  );
}

/** Differenzierungsstufe eines Feldes (Phase 8.2). */
export function DifferentiationSection({ items }: { items: Item[] }) {
  const item = items[0];
  if (!item || items.length > 1) return null;
  const level = item.differentiation ?? 'none';

  return (
    <Select
      label="Niveau"
      value={level}
      options={[
        { value: 'none', label: 'für alle' },
        { value: 'basic', label: 'Grundniveau ★' },
        { value: 'standard', label: 'mittleres Niveau ★★' },
        { value: 'advanced', label: 'erweitertes Niveau ★★★' },
      ]}
      onChange={(value) =>
        setItemProperty(
          [item.id],
          'differentiation' as keyof Item,
          (value ?? 'none') as Differentiation as never,
        )
      }
    />
  );
}

/** Tafelbild-Verhalten eines Feldes (Phase 7.6). */
export function BoardSection({ items }: { items: Item[] }) {
  const item = items[0];
  if (!item || items.length > 1) return null;
  const board = item.board ?? { movable: false, visibleAtStart: true, toggleOnTap: false };

  const set = (patch: Partial<typeof board>) => {
    setItemProperty([item.id], 'board' as keyof Item, { ...board, ...patch } as never);
  };

  return (
    <fieldset>
      <legend>Tafelbild</legend>
      <Checkbox
        label="Beweglich"
        checked={board.movable}
        onChange={(movable) => set({ movable })}
      />
      <Checkbox
        label="Beim Start sichtbar"
        checked={board.visibleAtStart}
        onChange={(visibleAtStart) => set({ visibleAtStart })}
      />
      <Checkbox
        label="Sichtbarkeit per Antippen"
        checked={board.toggleOnTap}
        onChange={(toggleOnTap) => set({ toggleOnTap })}
      />
    </fieldset>
  );
}
