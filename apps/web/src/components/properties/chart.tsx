import type { ChartItem, FormulaItem, Item } from '@abgen/model';
import { setItemProperty } from '../../state/actions.js';
import { NumberField } from '../NumberField.js';
import { Checkbox, Select } from './shared.js';

/** Diagramm und Formel einstellen (Phase 8.1). */

export function ChartProperties({ item }: { item: ChartItem }) {
  const set = <K extends keyof ChartItem>(key: K, value: ChartItem[K]) => {
    setItemProperty([item.id], key as keyof Item, value as never);
  };

  /** Datenpunkte als Text: „Hund 3“ je Zeile – schnell zu tippen. */
  const asText = item.points.map((point) => `${point.label} ${point.value}`).join('\n');

  return (
    <>
      <Select
        label="Art"
        value={item.kind}
        options={[
          { value: 'column', label: 'Säulen' },
          { value: 'bar', label: 'Balken' },
          { value: 'pie', label: 'Kreis' },
        ]}
        onChange={(kind) => set('kind', (kind ?? 'column') as ChartItem['kind'])}
      />

      <label className="field">
        <span>Daten (je Zeile „Name Zahl“)</span>
        <textarea
          aria-label="Daten"
          rows={5}
          value={asText}
          onChange={(event) =>
            set(
              'points',
              event.target.value
                .split('\n')
                .map((line) => line.trim())
                .filter((line) => line.length > 0)
                .map((line) => {
                  const match = /^(.*?)[\s:]+(-?\d+(?:[.,]\d+)?)$/u.exec(line);
                  return {
                    label: match ? match[1]!.trim() : line,
                    value: match ? Number(match[2]!.replace(',', '.')) : 0,
                  };
                }),
            )
          }
        />
      </label>

      {item.kind !== 'pie' ? (
        <>
          <Checkbox
            label="Achse unten"
            checked={item.axes?.showX !== false}
            onChange={(showX) =>
              set('axes', { showY: item.axes?.showY !== false, ...item.axes, showX })
            }
          />
          <Checkbox
            label="Achse links"
            checked={item.axes?.showY !== false}
            onChange={(showY) =>
              set('axes', { showX: item.axes?.showX !== false, ...item.axes, showY })
            }
          />
          <NumberField
            label="Höchstwert"
            step={1}
            min={1}
            max={100000}
            value={item.axes?.maxValue ?? null}
            onChange={(maxValue) =>
              set('axes', {
                showX: item.axes?.showX !== false,
                showY: item.axes?.showY !== false,
                ...item.axes,
                maxValue,
              })
            }
          />
        </>
      ) : null}

      <Checkbox
        label="Legende zeigen"
        checked={item.legend}
        onChange={(legend) => set('legend', legend)}
      />
    </>
  );
}

export function FormulaProperties({ item }: { item: FormulaItem }) {
  const set = <K extends keyof FormulaItem>(key: K, value: FormulaItem[K]) => {
    setItemProperty([item.id], key as keyof Item, value as never);
  };

  return (
    <>
      <label className="field">
        <span>Formel (AsciiMath)</span>
        <textarea
          aria-label="Formel"
          rows={3}
          value={item.source}
          onChange={(event) => set('source', event.target.value)}
        />
      </label>
      <p className="hint">
        Beispiele: <code>1/2</code> für einen Bruch, <code>x^2</code> für eine Potenz,
        <code> sqrt 9</code> für die Wurzel, <code>3 xx 4</code> für mal.
      </p>
      <NumberField
        label="Schriftgröße"
        unit="pt"
        step={1}
        min={6}
        max={72}
        value={item.fontSize}
        onChange={(fontSize) => set('fontSize', fontSize)}
      />
    </>
  );
}
