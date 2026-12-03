import { useState } from 'react';
import {
  MathOperationsIcon,
  CaretRightIcon,
  ShuffleIcon,
  PlusIcon,
  MinusIcon,
  XIcon,
  DivideIcon,
} from '@phosphor-icons/react';
import { FieldCatalog } from '../choices/FieldCatalog.js';
import {
  allowedSeconds,
  allowedStrategies,
  normalizeCalcLineConfig,
  type CalcLineSecond,
  type CalcLineStrategy,
} from '@abgen/generators';
import type {
  CalcLineConfig,
  Crossing,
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
import { WordProblemFields } from './wordProblem.js';

const OPERATIONS: { value: Operation; label: string }[] = [
  { value: 'add', label: 'Plus' },
  { value: 'sub', label: 'Minus' },
  { value: 'mul', label: 'Mal' },
  { value: 'div', label: 'Geteilt' },
];

/** Aufgabenarten ohne Zahlen: kein Zahlenraum, keine Null. */
const NO_RANGE_KINDS = new Set<TaskKind>([
  'gridPattern',
  'readColor',
  'syllableCarpet',
  'sentencePuzzle',
  'gapWords',
  'abcOrder',
  'pictureWrite',
  'wordPictureMatch',
]);

const CROSSINGS = [
  { value: 'any', label: 'beliebig' },
  { value: 'with', label: 'mit Übergang' },
  { value: 'without', label: 'ohne Übergang' },
];

/** Einstellungen eines Aufgabenfeldes (Phase 3.2, Anhang C). */
export function TaskProperties({ item }: { item: TaskItem }) {
  const [choosingKind, setChoosingKind] = useState(false);
  const warnings = taskWarnings(item.id);
  const config = item.config as Record<string, unknown>;

  return (
    <>
      <div className="task-kind-picker">
        <span className="choice-label">Aufgabenart</span>
        <button
          type="button"
          className="task-kind-current"
          aria-label="Aufgabenart ändern"
          aria-haspopup="dialog"
          onClick={() => setChoosingKind(true)}
        >
          <MathOperationsIcon size={22} aria-hidden="true" />
          <span>
            {TASK_KINDS.find((entry) => entry.kind === item.kind)?.label}
            <small>Andere Aufgabenart wählen</small>
          </span>
          <CaretRightIcon size={16} aria-hidden="true" />
        </button>
      </div>
      {choosingKind ? (
        <FieldCatalog
          type="task"
          purpose="change"
          selected={item.kind}
          onClose={() => setChoosingKind(false)}
          onChoose={(options) => setTaskKind(item.id, options.taskKind!)}
        />
      ) : null}

      <Select
        label="Modus"
        value={item.mode}
        options={[
          { value: 'generated', label: 'erzeugt' },
          { value: 'manual', label: 'von Hand' },
        ]}
        onChange={(value) => setTaskMode(item.id, value === 'manual' ? 'manual' : 'generated')}
      />

      {NO_RANGE_KINDS.has(item.kind) ? null : (
        <>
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
        </>
      )}

      {item.kind === 'operations' ? <OperationsFields item={item} /> : null}
      {item.kind === 'numberWall' ? <NumberWallFields item={item} /> : null}
      {item.kind === 'numberHouse' ? <NumberHouseFields item={item} /> : null}
      <Phase6Fields item={item} />
      {item.kind === 'wordProblem' ? <WordProblemFields item={item} /> : null}

      {item.kind === 'wordProblem' ? null : (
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
            onChange={(placeholder) =>
              setTaskDisplay(item.id, { placeholder: placeholder ?? 'box' })
            }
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
      )}

      <div className="button-row">
        <button type="button" onClick={() => regenerateTask(item.id, { reroll: true })}>
          <ShuffleIcon size={17} aria-hidden="true" /> Neu würfeln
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
        {['operations', 'numberWall', 'numberHouse'].includes(item.kind)
          ? 'Doppelklick schreibt in die Kästchen; Eingabe springt zum nächsten, Esc zurück zum Feld.'
          : 'Doppelklick öffnet die Liste der Vorgaben und Lösungen zum Bearbeiten.'}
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
        <div className="operation-choices">
          {OPERATIONS.map((operation) => (
            <Checkbox
              key={operation.value}
              label={operation.label}
              icon={
                { add: <PlusIcon />, sub: <MinusIcon />, mul: <XIcon />, div: <DivideIcon /> }[
                  operation.value
                ]
              }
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
        </div>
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
          <span>Einmaleins-Reihen (bei Geteilt: Divisoren; mit Komma getrennt)</span>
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

/** Einstellungen der Felder aus Phase 6.1 (Anhang C). */
type CrosswordEntry = { word: string; clue: string };

/**
 * Wörter des Kreuzworträtsels mit je einem Hinweis. Ohne Hinweis steht auf dem
 * Blatt eine Schreiblinie zum Selbstausfüllen.
 */
function CrosswordEntries({
  entries,
  onChange,
}: {
  entries: CrosswordEntry[];
  onChange(entries: CrosswordEntry[]): void;
}) {
  const [rows, setRows] = useState(entries);
  // Von außen geänderte Wörter (Rückgängig, Neu würfeln) übernehmen.
  const external = JSON.stringify(entries);
  const [seen, setSeen] = useState(external);
  if (seen !== external) {
    setSeen(external);
    setRows(entries);
  }
  const commit = (next: CrosswordEntry[]) =>
    onChange(
      next
        .map((entry) => ({ word: entry.word.trim(), clue: entry.clue.trim() }))
        .filter((entry) => entry.word.length > 0),
    );
  const edit = (index: number, patch: Partial<CrosswordEntry>) =>
    setRows((current) =>
      current.map((entry, position) => (position === index ? { ...entry, ...patch } : entry)),
    );
  return (
    <fieldset className="crossword-entries">
      <legend>Wörter und Hinweise</legend>
      {rows.map((entry, index) => (
        <div className="crossword-entry" key={index}>
          <input
            aria-label={`Wort ${index + 1}`}
            placeholder="Wort"
            value={entry.word}
            onChange={(event) => edit(index, { word: event.target.value })}
            onBlur={() => commit(rows)}
          />
          <input
            aria-label={`Hinweis zu Wort ${index + 1}`}
            placeholder="Hinweis (leer: Schreiblinie)"
            value={entry.clue}
            onChange={(event) => edit(index, { clue: event.target.value })}
            onBlur={() => commit(rows)}
          />
          <button
            type="button"
            className="icon-button"
            aria-label={`Wort ${index + 1} entfernen`}
            onClick={() => {
              const next = rows.filter((_, position) => position !== index);
              setRows(next);
              commit(next);
            }}
          >
            <XIcon size={16} aria-hidden="true" />
          </button>
        </div>
      ))}
      <button
        type="button"
        className="secondary"
        onClick={() => setRows([...rows, { word: '', clue: '' }])}
      >
        Wort hinzufügen
      </button>
    </fieldset>
  );
}

function Phase6Fields({ item }: { item: TaskItem }) {
  const config = item.config as Record<string, unknown>;
  const set = (patch: Record<string, unknown>) => setTaskConfig(item.id, patch as never);
  const number = (key: string, fallback: number) =>
    typeof config[key] === 'number' ? (config[key] as number) : fallback;

  switch (item.kind) {
    case 'numberTriangle':
      return (
        <>
          <Select
            label="Rechenart"
            value={(config.operation as string) ?? 'add'}
            options={[
              { value: 'add', label: 'Plus' },
              { value: 'mul', label: 'Mal' },
            ]}
            onChange={(operation) => set({ operation: operation ?? 'add' })}
          />
          <Select
            label="Gesucht"
            value={(config.taskType as string) ?? 'corners'}
            options={[
              { value: 'corners', label: 'Seiten' },
              { value: 'edges', label: 'Ecken' },
            ]}
            onChange={(taskType) => set({ taskType: taskType ?? 'corners' })}
          />
        </>
      );

    case 'arrowChain':
      return (
        <>
          <NumberField
            label="Kästchen"
            step={1}
            min={2}
            max={8}
            value={number('boxes', 4)}
            onChange={(boxes) => set({ boxes })}
          />
          <fieldset>
            <legend>Rechenarten</legend>
            {OPERATIONS.map((operation) => {
              const operations = (config.operations as string[]) ?? [];
              return (
                <Checkbox
                  key={operation.value}
                  label={operation.label}
                  icon={
                    { add: <PlusIcon />, sub: <MinusIcon />, mul: <XIcon />, div: <DivideIcon /> }[
                      operation.value
                    ]
                  }
                  checked={operations.includes(operation.value)}
                  onChange={(checked) =>
                    set({
                      operations: checked
                        ? [...operations, operation.value]
                        : operations.filter((entry) => entry !== operation.value),
                    })
                  }
                />
              );
            })}
          </fieldset>
          <Select
            label="Gesucht"
            value={(config.taskType as string) ?? 'result'}
            options={[
              { value: 'result', label: 'Zahlen nach vorn' },
              { value: 'start', label: 'Zahlen zurück' },
              { value: 'mixed', label: 'gemischt' },
              { value: 'operator', label: 'Pfeile' },
            ]}
            onChange={(taskType) => set({ taskType: taskType ?? 'result' })}
          />
          <Checkbox
            label="Beidseitig"
            checked={config.twoWay === true}
            onChange={(twoWay) => set({ twoWay })}
          />
        </>
      );

    case 'numberChain':
      return (
        <>
          <div className="grid-two">
            <NumberField
              label="Glieder"
              step={1}
              min={3}
              max={10}
              value={number('length', 5)}
              onChange={(length) => set({ length })}
            />
            <NumberField
              label="Schrittweite"
              step={1}
              min={1}
              max={100}
              value={number('step', 2)}
              onChange={(step) => set({ step })}
            />
          </div>
          <Select
            label="Rechenart"
            value={(config.operation as string) ?? 'add'}
            options={[
              { value: 'add', label: 'Plus' },
              { value: 'mul', label: 'Mal' },
            ]}
            onChange={(operation) => set({ operation: operation ?? 'add' })}
          />
          <Select
            label="Gesucht"
            value={(config.taskType as string) ?? 'forward'}
            options={[
              { value: 'forward', label: 'nach vorn' },
              { value: 'backward', label: 'rückwärts' },
              { value: 'gaps', label: 'Lücken' },
            ]}
            onChange={(taskType) => set({ taskType: taskType ?? 'forward' })}
          />
        </>
      );

    case 'arithmeticTable':
      return (
        <>
          <div className="grid-two">
            <NumberField
              label="Zeilen"
              step={1}
              min={1}
              max={6}
              value={number('rows', 3)}
              onChange={(rows) => set({ rows })}
            />
            <NumberField
              label="Spalten"
              step={1}
              min={1}
              max={6}
              value={number('cols', 3)}
              onChange={(cols) => set({ cols })}
            />
          </div>
          <Select
            label="Operator"
            value={(config.operation as string) ?? 'add'}
            options={OPERATIONS.map((operation) => ({
              value: operation.value,
              label: operation.label,
            }))}
            onChange={(operation) => set({ operation: operation ?? 'add' })}
          />
          <NumberField
            label="Kopfwerte verdecken"
            step={1}
            min={0}
            max={12}
            value={number('hiddenHeaders', 0)}
            onChange={(hiddenHeaders) => set({ hiddenHeaders })}
          />
        </>
      );

    case 'tenFrame':
    case 'twentyFrame':
    case 'hundredFrame':
      return (
        <>
          <Select
            label="Rechenart"
            value={(config.operation as string) ?? 'add'}
            options={[
              { value: 'add', label: 'Plus (zwei Farben)' },
              { value: 'sub', label: 'Minus (durchstreichen)' },
            ]}
            onChange={(operation) => set({ operation: operation ?? 'add' })}
          />
          <Select
            label="Gesucht"
            value={(config.taskType as string) ?? 'dots'}
            options={[
              { value: 'dots', label: 'Aufgabe zu den Punkten' },
              { value: 'task', label: 'Punkte zur Aufgabe' },
            ]}
            onChange={(taskType) => set({ taskType: taskType ?? 'dots' })}
          />
        </>
      );

    case 'hundredChart':
      return (
        <>
          <div className="grid-two">
            <NumberField
              label="Zeilen"
              step={1}
              min={1}
              max={10}
              value={number('rows', 10)}
              onChange={(rows) => set({ rows })}
            />
            <NumberField
              label="Spalten"
              step={1}
              min={1}
              max={10}
              value={number('cols', 10)}
              onChange={(cols) => set({ cols })}
            />
          </div>
          <NumberField
            label="Startzahl"
            step={1}
            min={0}
            max={9000}
            value={number('start', 1)}
            onChange={(start) => set({ start })}
          />
          <Select
            label="Sichtbare Zahlen"
            value={(config.visible as string) ?? 'random'}
            options={[
              { value: 'random', label: 'zufällig' },
              { value: 'row', label: 'eine Zeile' },
              { value: 'col', label: 'eine Spalte' },
              { value: 'diagonal', label: 'Diagonale' },
            ]}
            onChange={(visible) => set({ visible: visible ?? 'random' })}
          />
          {(config.visible ?? 'random') === 'random' ? (
            <NumberField
              label="Anzahl"
              step={1}
              min={1}
              max={100}
              value={number('visibleCount', 20)}
              onChange={(visibleCount) => set({ visibleCount })}
            />
          ) : null}
        </>
      );

    case 'numberLine':
      return (
        <>
          <div className="grid-two">
            <NumberField
              label="Schrittweite"
              step={1}
              min={1}
              max={100}
              value={number('step', 1)}
              onChange={(step) => set({ step })}
            />
            <NumberField
              label="Beschriftung jede"
              step={1}
              min={1}
              max={20}
              value={number('labelEvery', 5)}
              onChange={(labelEvery) => set({ labelEvery })}
            />
          </div>
          <NumberField
            label="Sprungbögen"
            step={1}
            min={0}
            max={6}
            value={number('jumps', 0)}
            onChange={(jumps) => set({ jumps })}
          />
          <Checkbox
            label="Kästchen an den Strichen"
            checked={config.boxes === true}
            onChange={(boxes) => set({ boxes })}
          />
        </>
      );

    case 'clock':
      return (
        <>
          <Select
            label="Vorgegeben"
            value={(config.given as string) ?? 'hands'}
            options={[
              { value: 'hands', label: 'Zeiger (Uhrzeit gesucht)' },
              { value: 'text', label: 'Uhrzeit (Zeiger gesucht)' },
            ]}
            onChange={(given) => set({ given: given ?? 'hands' })}
          />
          <Select
            label="Uhrzeiten"
            value={(config.restrict as string) ?? 'quarter'}
            options={[
              { value: 'full', label: 'volle Stunde' },
              { value: 'half', label: 'halbe Stunde' },
              { value: 'quarter', label: 'Viertelstunde' },
              { value: '5min', label: '5 Minuten' },
              { value: 'any', label: 'jede Minute' },
            ]}
            onChange={(restrict) => set({ restrict: restrict ?? 'quarter' })}
          />
          <Checkbox
            label="Zwei Uhrzeiten"
            checked={config.twoTimes === true}
            onChange={(twoTimes) => set({ twoTimes })}
          />
        </>
      );

    case 'writtenMethod':
      return (
        <>
          <Select
            label="Rechenart"
            value={(config.operation as string) ?? 'add'}
            options={OPERATIONS.map((operation) => ({
              value: operation.value,
              label: operation.label,
            }))}
            onChange={(operation) => set({ operation: operation ?? 'add' })}
          />
          <NumberField
            label="Anzahl Zahlen"
            step={1}
            min={2}
            max={5}
            value={number('operands', 2)}
            onChange={(operands) => set({ operands })}
          />
          <Checkbox
            label="Mit Übertrag"
            checked={config.carry === true}
            onChange={(carry) => set({ carry })}
          />
          <Checkbox
            label="Division mit Rest"
            checked={config.remainder === true}
            onChange={(remainder) => set({ remainder })}
          />
        </>
      );

    case 'abacus': {
      const size = config.size === 100 ? 100 : 20;
      return (
        <>
          <Select
            label="Rechenrahmen"
            value={String(size)}
            options={[
              { value: '20', label: 'Zwanzigerrahmen' },
              { value: '100', label: 'Hunderterrahmen' },
            ]}
            onChange={(value) => {
              const next = value === '100' ? 100 : 20;
              set({ size: next, range: { min: 1, max: next } });
            }}
          />
          <Select
            label="Gesucht"
            value={config.taskType === 'draw' ? 'draw' : 'read'}
            options={[
              { value: 'read', label: 'Zahl ablesen' },
              { value: 'draw', label: 'Kugeln einzeichnen' },
            ]}
            onChange={(value) => set({ taskType: value === 'draw' ? 'draw' : 'read' })}
          />
        </>
      );
    }

    case 'discoveryPacket':
      return (
        <>
          <Select
            label="Rechenart"
            value={config.operation === 'sub' ? 'sub' : 'add'}
            options={[
              { value: 'add', label: 'Plus' },
              { value: 'sub', label: 'Minus' },
            ]}
            onChange={(value) => set({ operation: value === 'sub' ? 'sub' : 'add' })}
          />
          <Checkbox
            label="Musterbruch (eine Aufgabe passt nicht)"
            checked={config.breakPattern === true}
            onChange={(breakPattern) => set({ breakPattern })}
          />
          <NumberField
            label="Schreiblinien „Was fällt dir auf?“"
            step={1}
            min={0}
            max={3}
            value={number('writingLines', 2)}
            onChange={(writingLines) => set({ writingLines })}
          />
        </>
      );

    case 'gridPattern':
      return (
        <>
          <Select
            label="Aufgabe"
            value={config.taskType === 'ornament' ? 'ornament' : 'mirror'}
            options={[
              { value: 'mirror', label: 'Spiegeln' },
              { value: 'ornament', label: 'Bandornament fortsetzen' },
            ]}
            onChange={(value) => set({ taskType: value === 'ornament' ? 'ornament' : 'mirror' })}
          />
          {config.taskType === 'ornament' ? null : (
            <Select
              label="Spiegelachse"
              value={config.axis === 'horizontal' ? 'horizontal' : 'vertical'}
              options={[
                { value: 'vertical', label: 'senkrecht' },
                { value: 'horizontal', label: 'waagerecht' },
              ]}
              onChange={(value) =>
                set({ axis: value === 'horizontal' ? 'horizontal' : 'vertical' })
              }
            />
          )}
          <Select
            label="Schwierigkeit"
            value={(config.difficulty as string) ?? 'medium'}
            options={[
              { value: 'easy', label: 'leicht' },
              { value: 'medium', label: 'mittel' },
              { value: 'hard', label: 'schwer' },
            ]}
            onChange={(value) => set({ difficulty: value ?? 'medium' })}
          />
        </>
      );

    case 'readColor':
      return (
        <div className="grid-two">
          <NumberField
            label="Sätze"
            step={1}
            min={1}
            max={8}
            value={number('sentences', 4)}
            onChange={(sentences) => set({ sentences })}
          />
          <NumberField
            label="Bilder ohne Satz"
            step={1}
            min={0}
            max={4}
            value={number('distractors', 2)}
            onChange={(distractors) => set({ distractors })}
          />
        </div>
      );

    case 'syllableCarpet':
      return (
        <>
          <label className="field">
            <span>Konsonanten</span>
            <input
              key={item.id + String(config.consonants ?? '')}
              aria-label="Konsonanten"
              placeholder="z. B. M L S"
              defaultValue={(config.consonants as string) ?? 'M L'}
              onBlur={(event) => set({ consonants: event.target.value.trim() })}
            />
          </label>
          <Select
            label="Vokale"
            value={config.vowels === 'extended' ? 'extended' : 'basic'}
            options={[
              { value: 'basic', label: 'a e i o u' },
              { value: 'extended', label: 'mit au ei eu' },
            ]}
            onChange={(value) => set({ vowels: value === 'extended' ? 'extended' : 'basic' })}
          />
          <Select
            label="Anordnung"
            value={config.layout === 'mixed' ? 'mixed' : 'ordered'}
            options={[
              { value: 'ordered', label: 'geordnet' },
              { value: 'mixed', label: 'gemischt' },
            ]}
            onChange={(value) => set({ layout: value === 'mixed' ? 'mixed' : 'ordered' })}
          />
          <Checkbox
            label="Silben großschreiben („Ma“)"
            checked={config.capital !== false}
            onChange={(capital) => set({ capital })}
          />
        </>
      );

    case 'sentencePuzzle':
      return (
        <label className="field">
          <span>Eigene Sätze (einer je Zeile, leer: Beispielsätze)</span>
          <textarea
            key={item.id + JSON.stringify(config.texts ?? [])}
            aria-label="Eigene Sätze"
            rows={4}
            defaultValue={((config.texts as string[]) ?? []).join('\n')}
            onBlur={(event) =>
              set({
                texts: event.target.value
                  .split('\n')
                  .map((text) => text.trim())
                  .filter((text) => text.length > 0),
              })
            }
          />
        </label>
      );

    case 'gapWords':
      return (
        <>
          <WordLines
            item={item}
            words={config.words}
            label="Wörter (eines je Zeile, leer: Beispielwörter)"
            set={set}
          />
          <label className="field">
            <span>Lücken</span>
            <select
              value={(config.gaps as string) ?? 'vowels'}
              onChange={(event) => set({ gaps: event.target.value })}
            >
              <option value="vowels">Vokale (au, ei, eu, ie als eine Lücke)</option>
              <option value="letters">bestimmte Buchstaben</option>
              <option value="random">ein Buchstabe, zufällig</option>
            </select>
          </label>
          {config.gaps === 'letters' ? (
            <label className="field">
              <span>Fehlende Buchstaben (z. B. ie oder sch ck)</span>
              <input
                key={item.id + String(config.letters ?? '')}
                defaultValue={(config.letters as string) ?? ''}
                onBlur={(event) => set({ letters: event.target.value.trim() })}
              />
            </label>
          ) : null}
        </>
      );

    case 'pictureWrite':
    case 'wordPictureMatch': {
      const pictures = (config.pictures as Record<string, string> | undefined) ?? {};
      const words = Array.isArray(config.words) ? (config.words as string[]) : [];
      const without = words.filter((word) => !pictures[word]);
      return (
        <>
          <p className="hint">
            Bilder kommen aus den Wortlisten: Wörter auswählen, dann „Übung erstellen“.
            {without.length ? ` Ohne Bild (nicht auf dem Blatt): ${without.join(', ')}.` : ''}
          </p>
          <WordLines item={item} words={config.words} label="Wörter (eines je Zeile)" set={set} />
          {item.kind === 'pictureWrite' ? (
            <Checkbox
              label="Schreiblinie (aus: Kästchen je Buchstabe)"
              checked={config.lines !== false}
              onChange={(lines) => set({ lines })}
            />
          ) : null}
        </>
      );
    }

    case 'abcOrder':
      return (
        <WordLines
          item={item}
          words={config.words}
          label="Wörter (eines je Zeile, leer: Beispielwörter)"
          set={set}
        />
      );

    case 'calcLine': {
      // Angezeigt wird, was der Generator tatsächlich nimmt; jede Änderung
      // läuft durch normalizeCalcLineConfig, damit nie Unpassendes stehen bleibt.
      const current = normalizeCalcLineConfig(config as CalcLineConfig);
      const update = (patch: Partial<CalcLineConfig>) =>
        set(normalizeCalcLineConfig({ ...current, ...patch }) as Record<string, unknown>);
      const operations = current.operations ?? ['add'];
      const second = current.second ?? 'tensUnits';
      const max = current.range.max;
      return (
        <>
          <Select
            label="Zahlenraum"
            value={[20, 100, 1000].includes(max) ? String(max) : null}
            options={[
              { value: '20', label: 'bis 20' },
              { value: '100', label: 'bis 100' },
              { value: '1000', label: 'bis 1000' },
            ]}
            onChange={(value) =>
              update({ range: { min: 0, max: Number(value ?? 100) }, second: undefined })
            }
          />
          <Select
            label="Rechenart"
            value={operations.length === 2 ? 'both' : operations[0]!}
            options={[
              { value: 'add', label: 'Plus' },
              { value: 'sub', label: 'Minus' },
              { value: 'both', label: 'beides' },
            ]}
            onChange={(value) =>
              update({
                operations: value === 'both' ? ['add', 'sub'] : [value === 'sub' ? 'sub' : 'add'],
              })
            }
          />
          {allowedSeconds(max).length > 1 ? (
            <Select
              label="Zweite Zahl"
              value={second}
              options={allowedSeconds(max).map((value) => ({
                value,
                label: CALC_LINE_SECOND_LABEL[value],
              }))}
              onChange={(value) => update({ second: (value ?? undefined) as CalcLineSecond })}
            />
          ) : null}
          <Select
            label="Rechenweg"
            value={current.strategy ?? null}
            options={allowedStrategies(second, operations).map((value) => ({
              value,
              label: CALC_LINE_STRATEGY_LABEL[value],
            }))}
            onChange={(value) => update({ strategy: (value ?? undefined) as CalcLineStrategy })}
          />
          <Select
            label="Bögen"
            value={current.arcs ?? 'given'}
            options={[
              { value: 'given', label: 'vorgegeben' },
              { value: 'empty', label: 'leerer Strich' },
            ]}
            onChange={(value) => update({ arcs: value === 'empty' ? 'empty' : 'given' })}
          />
          {second === 'units' ? null : (
            <>
              <Select
                label="Zehnerübergang"
                value={current.crossing?.tens ?? 'any'}
                options={CROSSINGS}
                onChange={(value) =>
                  update({ crossing: { ...current.crossing, tens: (value ?? 'any') as Crossing } })
                }
              />
              {max > 100 ? (
                <Select
                  label="Hunderterübergang"
                  value={current.crossing?.hundreds ?? 'any'}
                  options={CROSSINGS}
                  onChange={(value) =>
                    update({
                      crossing: { ...current.crossing, hundreds: (value ?? 'any') as Crossing },
                    })
                  }
                />
              ) : null}
            </>
          )}
        </>
      );
    }

    case 'partialWrittenMethod':
      return (
        <>
          <Select
            label="Rechenart"
            value={(config.operation as string) ?? 'add'}
            options={[
              { value: 'add', label: 'Plus' },
              { value: 'sub', label: 'Minus' },
            ]}
            onChange={(operation) => set({ operation: operation ?? 'add' })}
          />
          <Checkbox
            label="Rechenzeichen im Rechenweg"
            checked={config.showSigns !== false}
            onChange={(showSigns) => set({ showSigns })}
          />
        </>
      );

    case 'decomposition':
      return (
        <>
          <Select
            label="Übergang"
            value={String(config.crossing ?? 10)}
            options={[
              { value: '10', label: 'Zehner' },
              { value: '100', label: 'Hunderter' },
              { value: '1000', label: 'Tausender' },
            ]}
            onChange={(crossing) => set({ crossing: Number(crossing ?? 10) })}
          />
          <Select
            label="Rechenart"
            value={(config.operation as string) ?? 'add'}
            options={[
              { value: 'add', label: 'Plus' },
              { value: 'sub', label: 'Minus' },
            ]}
            onChange={(operation) => set({ operation: operation ?? 'add' })}
          />
          <NumberField
            label="Anzahl Aufgaben"
            step={1}
            min={1}
            max={12}
            value={number('count', 4)}
            onChange={(count) => set({ count })}
          />
        </>
      );

    case 'comparison':
      return (
        <>
          <NumberField
            label="Anzahl Aufgaben"
            step={1}
            min={1}
            max={20}
            value={number('count', 6)}
            onChange={(count) => set({ count })}
          />
          <Checkbox
            label="Auch „=“"
            checked={config.allowEqual === true}
            onChange={(allowEqual) => set({ allowEqual })}
          />
          <Checkbox
            label="Mit Rechnungen"
            checked={config.withTasks === true}
            onChange={(withTasks) => set({ withTasks })}
          />
        </>
      );

    case 'magicSquare':
      return (
        <>
          <Select
            label="Größe"
            value={String(config.size ?? 3)}
            options={[
              { value: '3', label: '3 × 3' },
              { value: '5', label: '5 × 5' },
            ]}
            onChange={(size) => set({ size: Number(size ?? 3) })}
          />
          <NumberField
            label="Sichtbare Felder"
            step={1}
            min={1}
            max={24}
            value={number('givenCount', 5)}
            onChange={(givenCount) => set({ givenCount })}
          />
        </>
      );

    case 'operatorWheel':
      return (
        <>
          <Select
            label="Rechenart"
            value={(config.operation as string) ?? 'add'}
            options={OPERATIONS.map((operation) => ({
              value: operation.value,
              label: operation.label,
            }))}
            onChange={(operation) => set({ operation: operation ?? 'add' })}
          />
          <NumberField
            label="Strahlen"
            step={1}
            min={3}
            max={10}
            value={number('spokes', 6)}
            onChange={(spokes) => set({ spokes })}
          />
          <Checkbox
            label="Mitte zeigen"
            checked={config.withCenter !== false}
            onChange={(withCenter) => set({ withCenter })}
          />
        </>
      );

    case 'calcWheel':
      return (
        <>
          <div className="grid-two">
            <NumberField
              label="Ringe"
              step={1}
              min={2}
              max={3}
              value={number('rings', 2)}
              onChange={(rings) => set({ rings })}
            />
            <NumberField
              label="Segmente"
              step={1}
              min={3}
              max={12}
              value={number('segments', 6)}
              onChange={(segments) => set({ segments })}
            />
          </div>
          <Select
            label="Rechenart"
            value={(config.operation as string) ?? 'add'}
            options={[
              { value: 'add', label: 'Plus' },
              { value: 'mul', label: 'Mal' },
            ]}
            onChange={(operation) => set({ operation: operation ?? 'add' })}
          />
          <Select
            label="Lücken"
            value={(config.gaps as string) ?? 'ring'}
            options={[
              { value: 'ring', label: 'ringweise' },
              { value: 'alternating', label: 'abwechselnd' },
            ]}
            onChange={(gaps) => set({ gaps: gaps ?? 'ring' })}
          />
        </>
      );

    case 'multiplicationGrid':
      return (
        <>
          <div className="grid-two">
            <NumberField
              label="Zeilen"
              step={1}
              min={2}
              max={5}
              value={number('rows', 3)}
              onChange={(rows) => set({ rows })}
            />
            <NumberField
              label="Spalten"
              step={1}
              min={2}
              max={5}
              value={number('cols', 3)}
              onChange={(cols) => set({ cols })}
            />
          </div>
          <Select
            label="Stufe"
            value={(config.level as string) ?? 'medium'}
            options={[
              { value: 'easy', label: 'leicht' },
              { value: 'medium', label: 'mittel' },
              { value: 'hard', label: 'schwer (Kontrollzahl gesucht)' },
            ]}
            onChange={(level) => set({ level: level ?? 'medium' })}
          />
        </>
      );

    case 'geoboard':
      return (
        <>
          <NumberField
            label="Nägel je Seite"
            step={1}
            min={3}
            max={10}
            value={number('pins', 5)}
            onChange={(pins) => set({ pins })}
          />
          <Select
            label="Aufgabe"
            value={(config.taskType as string) ?? 'area'}
            options={[
              { value: 'area', label: 'Fläche' },
              { value: 'perimeter', label: 'Umfang' },
              { value: 'mirror', label: 'Spiegelbild ergänzen' },
              { value: 'axis', label: 'Spiegelachse finden' },
              { value: 'rotate', label: 'Drehung' },
              { value: 'rightAngles', label: 'rechte Winkel' },
              { value: 'parallels', label: 'Parallelen' },
              { value: 'coordinates', label: 'Koordinaten' },
            ]}
            onChange={(taskType) => set({ taskType: taskType ?? 'area' })}
          />
        </>
      );

    case 'placeValueTable':
      return (
        <>
          <div className="grid-two">
            <NumberField
              label="Stellen"
              step={1}
              min={2}
              max={6}
              value={number('places', 3)}
              onChange={(places) => set({ places })}
            />
            <NumberField
              label="Zeilen"
              step={1}
              min={1}
              max={12}
              value={number('count', 4)}
              onChange={(count) => set({ count })}
            />
          </div>
          <Select
            label="Gesucht"
            value={(config.taskType as string) ?? 'split'}
            options={[
              { value: 'split', label: 'Stellen eintragen' },
              { value: 'join', label: 'Zahl bilden' },
            ]}
            onChange={(taskType) => set({ taskType: taskType ?? 'split' })}
          />
        </>
      );

    case 'money':
      return (
        <>
          <NumberField
            label="Höchstbetrag"
            unit="ct"
            step={10}
            min={10}
            max={100000}
            value={number('maxCents', 2000)}
            onChange={(maxCents) => set({ maxCents })}
          />
          <Select
            label="Geldstücke"
            value={(config.pieces as string) ?? 'both'}
            options={[
              { value: 'both', label: 'Münzen und Scheine' },
              { value: 'coins', label: 'nur Münzen' },
              { value: 'notes', label: 'nur Scheine' },
            ]}
            onChange={(pieces) => set({ pieces: pieces ?? 'both' })}
          />
          <Select
            label="Gesucht"
            value={(config.taskType as string) ?? 'pay'}
            options={[
              { value: 'pay', label: 'passend bezahlen' },
              { value: 'read', label: 'Betrag ablesen' },
            ]}
            onChange={(taskType) => set({ taskType: taskType ?? 'pay' })}
          />
          <NumberField
            label="Aufgaben"
            step={1}
            min={1}
            max={10}
            value={number('count', 4)}
            onChange={(count) => set({ count })}
          />
        </>
      );

    case 'baseTenBlocks':
      return (
        <>
          <Select
            label="Gesucht"
            value={(config.taskType as string) ?? 'count'}
            options={[
              { value: 'count', label: 'Blöcke zählen' },
              { value: 'build', label: 'Blöcke legen' },
            ]}
            onChange={(taskType) => set({ taskType: taskType ?? 'count' })}
          />
          <NumberField
            label="Aufgaben"
            step={1}
            min={1}
            max={6}
            value={number('count', 3)}
            onChange={(count) => set({ count })}
          />
        </>
      );

    case 'multipleChoice':
      return (
        <>
          <NumberField
            label="Aufgaben"
            step={1}
            min={1}
            max={10}
            value={number('count', 4)}
            onChange={(count) => set({ count })}
          />
          <label className="field">
            <span>Eigene Fragen: Frage | Auswahl mit Semikolon | richtige Antwort</span>
            <textarea
              key={item.id + JSON.stringify(config.statements)}
              aria-label="Eigene Ankreuzfragen"
              rows={5}
              defaultValue={(
                (config.statements as { text: string; options?: string[]; answer?: string }[]) ?? []
              )
                .map(
                  (entry) =>
                    `${entry.text} | ${(entry.options ?? []).join('; ')} | ${entry.answer ?? ''}`,
                )
                .join('\n')}
              placeholder="Wie viele Beine hat ein Hund? | 2; 4; 6 | 4"
              onBlur={(event) =>
                set({
                  statements: event.target.value
                    .split('\n')
                    .filter((line) => line.trim())
                    .map((line) => {
                      const [text, options, answer] = line.split('|').map((part) => part.trim());
                      return {
                        text: text ?? '',
                        options: (options ?? '')
                          .split(';')
                          .map((part) => part.trim())
                          .filter(Boolean),
                        answer: answer ?? '',
                      };
                    }),
                })
              }
            />
          </label>
        </>
      );
    case 'trueFalse':
      return (
        <>
          <NumberField
            label="Aufgaben"
            step={1}
            min={1}
            max={12}
            value={number('count', 5)}
            onChange={(count) => set({ count })}
          />
          <label className="field">
            <span>Eigene Aufgaben (je Zeile „Text | richtig“)</span>
            <textarea
              key={item.id + JSON.stringify(item.config)}
              aria-label="Eigene Aufgaben"
              rows={4}
              defaultValue={((config.statements as { text: string; correct?: boolean }[]) ?? [])
                .map((entry) => `${entry.text} | ${entry.correct === false ? 'falsch' : 'richtig'}`)
                .join('\n')}
              onBlur={(event) =>
                set({
                  statements: event.target.value
                    .split('\n')
                    .map((line) => line.trim())
                    .filter((line) => line.length > 0)
                    .map((line) => {
                      const [text, flag] = line.split('|').map((part) => part.trim());
                      return { text: text ?? '', correct: (flag ?? 'richtig') !== 'falsch' };
                    }),
                })
              }
            />
          </label>
        </>
      );

    case 'matching':
      return (
        <>
          <NumberField
            label="Paare"
            step={1}
            min={2}
            max={8}
            value={number('count', 5)}
            onChange={(count) => set({ count })}
          />
          <label className="field">
            <span>Eigene Paare (je Zeile „links | rechts“)</span>
            <textarea
              key={item.id + JSON.stringify(item.config)}
              aria-label="Eigene Paare"
              rows={4}
              defaultValue={((config.pairs as { left: string; right: string }[]) ?? [])
                .map((pair) => `${pair.left} | ${pair.right}`)
                .join('\n')}
              onBlur={(event) =>
                set({
                  pairs: event.target.value
                    .split('\n')
                    .map((line) => line.trim())
                    .filter((line) => line.includes('|'))
                    .map((line) => {
                      const [left, right] = line.split('|').map((part) => part.trim());
                      return { left: left ?? '', right: right ?? '' };
                    }),
                })
              }
            />
          </label>
        </>
      );

    case 'crossword':
      return (
        <>
          <NumberField
            label="Gittergröße"
            step={1}
            min={5}
            max={20}
            value={number('size', 11)}
            onChange={(size) => set({ size })}
          />
          <CrosswordEntries
            key={item.id}
            entries={(config.entries as CrosswordEntry[] | undefined) ?? []}
            onChange={(entries) => set({ entries })}
          />
        </>
      );

    case 'syllablePuzzle':
      return (
        <label className="field">
          <span>Wörter mit Silben („Ta=sche“)</span>
          <textarea
            key={item.id + JSON.stringify(item.config)}
            aria-label="Wörter mit Silben"
            rows={4}
            defaultValue={((config.words as string[]) ?? []).join('\n')}
            onBlur={(event) =>
              set({
                words: event.target.value
                  .split('\n')
                  .map((word) => word.trim())
                  .filter((word) => word.length > 0),
              })
            }
          />
        </label>
      );

    case 'phonicsTable':
      return (
        <NumberField
          label="Spalten"
          step={1}
          min={3}
          max={8}
          value={number('cols', 6)}
          onChange={(cols) => set({ cols })}
        />
      );

    default:
      return null;
  }
}

const CALC_LINE_SECOND_LABEL: Record<CalcLineSecond, string> = {
  units: 'Einer (E)',
  tensUnits: 'Zehner und Einer (ZE)',
  hundredsTensUnits: 'Hunderter, Zehner, Einer (HZE)',
};

const CALC_LINE_STRATEGY_LABEL: Record<CalcLineStrategy, string> = {
  stepwise: 'Schrittweise',
  tensStop: 'Zehnerstopp',
  compensate: 'Hilfsaufgabe',
  complement: 'Ergänzen',
};

/** Wörter einer Wortübung, eines je Zeile. */
function WordLines({
  item,
  words,
  label,
  set,
}: {
  item: { id: string };
  words: unknown;
  label: string;
  set(patch: Record<string, unknown>): void;
}) {
  const list = Array.isArray(words) ? (words as string[]) : [];
  return (
    <label className="field">
      <span>{label}</span>
      <textarea
        key={item.id + JSON.stringify(list)}
        aria-label="Wörter"
        rows={5}
        defaultValue={list.join('\n')}
        onBlur={(event) =>
          set({
            words: event.target.value
              .split('\n')
              .map((word) => word.trim())
              .filter((word) => word.length > 0),
          })
        }
      />
    </label>
  );
}
