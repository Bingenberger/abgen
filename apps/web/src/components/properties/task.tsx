import type {
  NumberHouseConfig,
  NumberWallConfig,
  OperationsConfig,
  TaskItem,
  TaskKind,
  Operation,
} from '@abgen/model';
import { TASK_KINDS } from '../../state/factories.js';
import {
  regenerateTask,
  setTaskConfig,
  setTaskDisplay,
  setTaskKind,
  setTaskMode,
  taskWarnings,
} from '../../state/taskActions.js';
import { NumberField } from '../NumberField.js';
import { Checkbox, Select } from './shared.js';

const OPERATIONS: { value: Operation; label: string }[] = [
  { value: 'add', label: 'Plus' },
  { value: 'sub', label: 'Minus' },
  { value: 'mul', label: 'Mal' },
  { value: 'div', label: 'Geteilt' },
];

const CROSSINGS = [
  { value: 'any', label: 'beliebig' },
  { value: 'with', label: 'mit Übergang' },
  { value: 'without', label: 'ohne Übergang' },
];

/** Einstellungen eines Aufgabenfeldes (Phase 3.2, Anhang C). */
export function TaskProperties({ item }: { item: TaskItem }) {
  const warnings = taskWarnings(item.id);
  const config = item.config as Record<string, unknown>;

  return (
    <>
      <Select
        label="Aufgabenart"
        value={item.kind}
        options={TASK_KINDS.map((entry) => ({ value: entry.kind, label: entry.label }))}
        onChange={(value) => setTaskKind(item.id, (value ?? 'operations') as TaskKind)}
      />

      <Select
        label="Modus"
        value={item.mode}
        options={[
          { value: 'generated', label: 'erzeugt' },
          { value: 'manual', label: 'von Hand' },
        ]}
        onChange={(value) => setTaskMode(item.id, value === 'manual' ? 'manual' : 'generated')}
      />

      <div className="grid-two">
        <NumberField
          label="Zahlenraum von"
          step={1}
          min={0}
          max={100000}
          value={(config.range as { min: number }).min}
          onChange={(min) =>
            setTaskConfig(item.id, {
              range: { ...(config.range as { min: number; max: number }), min },
            })
          }
        />
        <NumberField
          label="bis"
          step={1}
          min={1}
          max={100000}
          value={(config.range as { max: number }).max}
          onChange={(max) =>
            setTaskConfig(item.id, {
              range: { ...(config.range as { min: number; max: number }), max },
            })
          }
        />
      </div>

      <Checkbox
        label="Null erlaubt"
        checked={config.allowZero === true}
        onChange={(allowZero) => setTaskConfig(item.id, { allowZero })}
      />

      {item.kind === 'operations' ? <OperationsFields item={item} /> : null}
      {item.kind === 'numberWall' ? <NumberWallFields item={item} /> : null}
      {item.kind === 'numberHouse' ? <NumberHouseFields item={item} /> : null}

      <fieldset>
        <legend>Darstellung</legend>
        <div className="grid-two">
          <NumberField
            label="Zellbreite"
            unit="mm"
            step={0.5}
            min={4}
            max={40}
            value={typeof item.display.cellWidth === 'number' ? item.display.cellWidth : 12}
            onChange={(cellWidth) => setTaskDisplay(item.id, { cellWidth })}
          />
          <NumberField
            label="Zellhöhe"
            unit="mm"
            step={0.5}
            min={4}
            max={40}
            value={typeof item.display.cellHeight === 'number' ? item.display.cellHeight : 8}
            onChange={(cellHeight) => setTaskDisplay(item.id, { cellHeight })}
          />
        </div>
        <Select
          label="Lücken"
          value={(item.display.placeholder as string) ?? 'box'}
          options={[
            { value: 'box', label: 'Kästchen' },
            { value: 'line', label: 'Linie' },
            { value: 'none', label: 'ohne' },
          ]}
          onChange={(placeholder) => setTaskDisplay(item.id, { placeholder: placeholder ?? 'box' })}
        />
        {item.kind === 'operations' ? (
          <NumberField
            label="Anzahl Aufgaben"
            step={1}
            min={1}
            max={40}
            value={typeof item.display.maxTasks === 'number' ? item.display.maxTasks : null}
            onChange={(maxTasks) => setTaskDisplay(item.id, { maxTasks })}
          />
        ) : null}
      </fieldset>

      <div className="button-row">
        <button type="button" onClick={() => regenerateTask(item.id, { reroll: true })}>
          Neu würfeln
        </button>
      </div>

      {warnings.length > 0 ? (
        <ul className="task-warnings">
          {warnings.map((warning, index) => (
            <li key={index} data-severity={warning.severity}>
              {warning.message}
            </li>
          ))}
        </ul>
      ) : null}

      <p className="hint">
        Doppelklick auf das Feld schreibt in die Kästchen; Eingabe springt zum nächsten, Esc zurück
        zum Feld.
      </p>
    </>
  );
}

function OperationsFields({ item }: { item: TaskItem }) {
  const config = item.config as OperationsConfig;
  const operations = config.operations ?? [];

  return (
    <>
      <fieldset>
        <legend>Rechenarten</legend>
        {OPERATIONS.map((operation) => (
          <Checkbox
            key={operation.value}
            label={operation.label}
            checked={operations.includes(operation.value)}
            onChange={(checked) =>
              setTaskConfig(item.id, {
                operations: checked
                  ? [...operations, operation.value]
                  : operations.filter((entry) => entry !== operation.value),
              } as Partial<OperationsConfig>)
            }
          />
        ))}
      </fieldset>

      <Select
        label="Aufgabentyp"
        value={config.taskType}
        options={[
          { value: 'result', label: 'Ergebnis gesucht' },
          { value: 'first', label: 'erste Zahl gesucht' },
          { value: 'second', label: 'zweite Zahl gesucht' },
          { value: 'mixed', label: 'gemischt' },
        ]}
        onChange={(taskType) =>
          setTaskConfig(item.id, { taskType: taskType ?? 'result' } as Partial<OperationsConfig>)
        }
      />

      <Select
        label="Schöne Päckchen"
        value={config.strategy ?? 'none'}
        options={[
          { value: 'none', label: 'keine' },
          { value: 'analogy', label: 'Analogie' },
          { value: 'inverse', label: 'Umkehraufgabe' },
          { value: 'swap', label: 'Tauschaufgabe' },
          { value: 'neighbour', label: 'Nachbaraufgabe' },
        ]}
        onChange={(strategy) =>
          setTaskConfig(item.id, {
            strategy: (strategy ?? 'none') as OperationsConfig['strategy'],
          } as Partial<OperationsConfig>)
        }
      />

      <fieldset>
        <legend>Übergänge</legend>
        {(
          [
            ['tens', 'Zehner'],
            ['hundreds', 'Hunderter'],
            ['thousands', 'Tausender'],
          ] as const
        ).map(([place, label]) => (
          <Select
            key={place}
            label={label}
            value={config.crossing?.[place] ?? 'any'}
            options={CROSSINGS}
            onChange={(value) =>
              setTaskConfig(item.id, {
                crossing: { ...config.crossing, [place]: value ?? 'any' },
              } as Partial<OperationsConfig>)
            }
          />
        ))}
      </fieldset>

      {operations.includes('mul') || operations.includes('div') ? (
        <label className="field">
          <span>Einmaleins-Reihen (mit Komma getrennt)</span>
          <input
            type="text"
            value={(config.timesTables ?? []).join(', ')}
            placeholder="z. B. 3, 7"
            onChange={(event) =>
              setTaskConfig(item.id, {
                timesTables: event.target.value
                  .split(',')
                  .map((part) => Number.parseInt(part.trim(), 10))
                  .filter((value) => Number.isInteger(value) && value > 0),
              } as Partial<OperationsConfig>)
            }
          />
        </label>
      ) : null}

      {operations.includes('div') ? (
        <Checkbox
          label="Division mit Rest"
          checked={config.remainder === true}
          onChange={(remainder) =>
            setTaskConfig(item.id, { remainder } as Partial<OperationsConfig>)
          }
        />
      ) : null}

      <PatternFields item={item} slots={['a', 'b', 'result']} />
    </>
  );
}

function NumberWallFields({ item }: { item: TaskItem }) {
  const config = item.config as NumberWallConfig;
  return (
    <>
      <NumberField
        label="Ebenen"
        step={1}
        min={2}
        max={6}
        value={config.levels}
        onChange={(levels) => setTaskConfig(item.id, { levels } as Partial<NumberWallConfig>)}
      />
      <Select
        label="Rechenart"
        value={config.operation}
        options={[
          { value: 'add', label: 'Plus' },
          { value: 'mul', label: 'Mal' },
        ]}
        onChange={(operation) =>
          setTaskConfig(item.id, {
            operation: (operation ?? 'add') as 'add' | 'mul',
          } as Partial<NumberWallConfig>)
        }
      />
      <Select
        label="Aufgabentyp"
        value={config.taskType}
        options={[
          { value: 'base', label: 'Grundreihe vorgegeben' },
          { value: 'roof', label: 'Dach vorgegeben' },
          { value: 'gaps', label: 'Lücken' },
          { value: 'mixed', label: 'gemischt' },
        ]}
        onChange={(taskType) =>
          setTaskConfig(item.id, { taskType: taskType ?? 'base' } as Partial<NumberWallConfig>)
        }
      />
      <PatternFields item={item} slots={['base', 'top']} />
    </>
  );
}

function NumberHouseFields({ item }: { item: TaskItem }) {
  const config = item.config as NumberHouseConfig;
  return (
    <>
      <NumberField
        label="Stockwerke"
        step={1}
        min={1}
        max={12}
        value={config.floors}
        onChange={(floors) => setTaskConfig(item.id, { floors } as Partial<NumberHouseConfig>)}
      />
      <Select
        label="Aufgabentyp"
        value={config.taskType}
        options={[
          { value: 'halves', label: 'Hälften' },
          { value: 'roof', label: 'Dach gesucht' },
          { value: 'mixed', label: 'gemischt' },
        ]}
        onChange={(taskType) =>
          setTaskConfig(item.id, { taskType: taskType ?? 'halves' } as Partial<NumberHouseConfig>)
        }
      />
      <PatternFields item={item} slots={['roof']} />
    </>
  );
}

const SLOT_LABEL: Record<string, string> = {
  a: 'erste Zahl',
  b: 'zweite Zahl',
  result: 'Ergebnis',
  base: 'Grundreihe',
  top: 'Dach',
  roof: 'Dach',
};

/** Ziffernmuster je Stelle („x“ = beliebige Ziffer, Anhang C). */
function PatternFields({ item, slots }: { item: TaskItem; slots: string[] }) {
  const patterns = (item.config as { patterns?: Record<string, string> }).patterns ?? {};
  return (
    <fieldset>
      <legend>Ziffernmuster</legend>
      {slots.map((slot) => (
        <label className="field" key={slot}>
          <span>{SLOT_LABEL[slot] ?? slot}</span>
          <input
            type="text"
            value={patterns[slot] ?? ''}
            placeholder="z. B. x0"
            aria-label={`Ziffernmuster ${SLOT_LABEL[slot] ?? slot}`}
            onChange={(event) => {
              const value = event.target.value.trim();
              const next = { ...patterns };
              if (value) next[slot] = value;
              else delete next[slot];
              setTaskConfig(item.id, { patterns: next } as never);
            }}
          />
        </label>
      ))}
      <p className="hint">„x“ steht für eine beliebige Ziffer, die Länge für die Stellenzahl.</p>
    </fieldset>
  );
}
