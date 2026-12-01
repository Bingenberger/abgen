import { LEVELS, type Item, type Level, type PictogramItem, type QrItem } from '@abgen/model';
import { LEVEL_MARK } from '@abgen/render';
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

/** Lerngruppen eines Feldes: auf welchen Blättern es erscheint. */
export function LevelSection({ items }: { items: Item[] }) {
  const item = items[0];
  if (!item || items.length > 1) return null;
  const levels = item.levels ?? [];
  const write = (next: Level[]) =>
    setItemProperty(
      [item.id],
      'levels' as keyof Item,
      (next.length ? LEVELS.filter((level) => next.includes(level)) : undefined) as never,
    );

  return (
    <div className="level-section">
      <div className="level-choices" role="group" aria-label="Erscheint für">
        <span className="level-label">Erscheint für</span>
        <button type="button" aria-pressed={levels.length === 0} onClick={() => write([])}>
          allen Blättern
        </button>
        {LEVELS.map((level) => (
          <button
            key={level}
            type="button"
            aria-pressed={levels.includes(level)}
            onClick={() =>
              write(
                levels.includes(level)
                  ? levels.filter((entry) => entry !== level)
                  : [...levels, level],
              )
            }
          >
            {LEVEL_MARK[level]}
          </button>
        ))}
      </div>
      <p className="hint">Jede Lerngruppe bekommt beim Drucken ein eigenes Blatt.</p>
    </div>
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
