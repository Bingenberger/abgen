import { useState } from 'react';
import {
  WORD_PROBLEM_DISPLAY_DEFAULTS,
  WORD_PROBLEM_THEMES,
  type Operation,
  type TaskItem,
  type ValueFormat,
  type WordProblemConfig,
  type WordProblemDisplay,
  type WordProblemTemplate,
  type WordProblemTheme,
} from '@abgen/model';
import { templateById, WORD_PROBLEM_TEMPLATES } from '@abgen/generators';
import { setTaskConfig, setTaskDisplay, taskWarnings } from '../../state/taskActions.js';
import { NumberField } from '../NumberField.js';
import { Checkbox, Select } from './shared.js';

const THEME_LABEL: Record<WordProblemTheme, string> = {
  sach: 'Sachaufgabe',
  raetsel: 'Rätsel',
  zeit: 'Zeit',
  geld: 'Geld',
};

const OPERATIONS: { value: Operation; label: string }[] = [
  { value: 'add', label: 'Plus' },
  { value: 'sub', label: 'Minus' },
  { value: 'mul', label: 'Mal' },
  { value: 'div', label: 'Geteilt' },
];

const FORMAT_LABEL: Record<ValueFormat, string> = {
  number: 'Zahl',
  euro: 'Euro',
  time: 'Uhrzeit',
  duration: 'Dauer',
};

/** Platzhalter, die in einem eigenen Text vorkommen. */
function usedVars(template: WordProblemTemplate): string[] {
  const names = new Set<string>();
  for (const source of [template.text, template.question, template.answer, ...template.calcs])
    for (const match of source.matchAll(/\{\s*([a-f])\s*\}/gu)) names.add(match[1]!);
  return [...names].sort();
}

/**
 * Textfeld, das erst beim Verlassen übernimmt – und nur, wenn sich etwas
 * geändert hat (kein leerer Rückgängig-Schritt).
 */
function CommitText({
  label,
  value,
  onCommit,
  multiline,
  error,
}: {
  label: string;
  value: string;
  onCommit(value: string): void;
  multiline?: boolean;
  error?: string | undefined;
}) {
  const [draft, setDraft] = useState(value);
  const [seen, setSeen] = useState(value);
  if (seen !== value) {
    setSeen(value);
    setDraft(value);
  }
  const commit = () => {
    if (draft !== value) onCommit(draft);
  };
  const id = `wp-${label.replace(/\W+/gu, '-')}`;
  return (
    <label className="field">
      <span>{label}</span>
      {multiline ? (
        <textarea
          aria-label={label}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? `${id}-error` : undefined}
          rows={3}
          value={draft}
          onChange={(event) => setDraft(event.target.value)}
          onBlur={commit}
        />
      ) : (
        <input
          aria-label={label}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? `${id}-error` : undefined}
          value={draft}
          onChange={(event) => setDraft(event.target.value)}
          onBlur={commit}
          onKeyDown={(event) => {
            if (event.key === 'Enter') commit();
          }}
        />
      )}
      {error ? (
        <small className="field-error" id={`${id}-error`} role="alert">
          {error}
        </small>
      ) : null}
    </label>
  );
}

/** Uhrzeit-Grenzen als „hh:mm“ anzeigen, sonst als Zahl. */
const asClock = (minutes: number) =>
  `${Math.floor(minutes / 60)}:${String(minutes % 60).padStart(2, '0')}`;
const fromClock = (text: string): number | null => {
  const match = /^(\d{1,2})(?::(\d{2}))?$/u.exec(text.trim());
  return match ? Number(match[1]) * 60 + Number(match[2] ?? 0) : null;
};

function VarFields({
  name,
  template,
  onChange,
}: {
  name: string;
  template: WordProblemTemplate;
  onChange(next: WordProblemTemplate): void;
}) {
  const spec = template.vars[name] ?? {};
  const format = spec.format ?? 'number';
  const set = (patch: Record<string, unknown>) => {
    const next = { ...spec, ...patch };
    for (const key of Object.keys(next))
      if ((next as Record<string, unknown>)[key] === undefined)
        delete (next as Record<string, unknown>)[key];
    onChange({ ...template, vars: { ...template.vars, [name]: next } });
  };
  // Euro-Schritte stehen in Cent im Modell, angezeigt in Euro.
  const scale = format === 'euro' ? 100 : 1;
  const fine = format === 'euro' || spec.decimal === true;
  const unitProps: { unit?: string } =
    format === 'euro' ? { unit: '€' } : format === 'duration' ? { unit: 'min' } : {};
  return (
    <fieldset className="word-problem-var">
      <legend>Platzhalter {`{${name}}`}</legend>
      <Select
        label={`Format von {${name}}`}
        value={format}
        presentation="select"
        options={(Object.keys(FORMAT_LABEL) as ValueFormat[]).map((value) => ({
          value,
          label: FORMAT_LABEL[value],
        }))}
        onChange={(value) => set({ format: (value ?? 'number') as ValueFormat })}
      />
      {format === 'time' ? (
        <div className="grid-two">
          <CommitText
            label={`{${name}} frühestens`}
            value={asClock(spec.min ?? 480)}
            onCommit={(text) => set({ min: fromClock(text) ?? undefined })}
          />
          <CommitText
            label={`{${name}} spätestens`}
            value={asClock(spec.max ?? 1080)}
            onCommit={(text) => set({ max: fromClock(text) ?? undefined })}
          />
        </div>
      ) : (
        <div className="grid-two">
          <NumberField
            label={`{${name}} von`}
            {...unitProps}
            step={fine ? 0.1 : 1}
            min={0}
            max={100000}
            value={spec.min ?? null}
            onChange={(min) => set({ min: min ?? undefined })}
          />
          <NumberField
            label={`{${name}} bis`}
            {...unitProps}
            step={fine ? 0.1 : 1}
            min={0}
            max={100000}
            value={spec.max ?? null}
            onChange={(max) => set({ max: max ?? undefined })}
          />
        </div>
      )}
      <NumberField
        label={`{${name}} Schritt`}
        {...(format === 'number' ? {} : { unit: format === 'euro' ? '€' : 'min' })}
        step={fine ? 0.05 : 1}
        min={0}
        max={10000}
        value={spec.step === undefined ? null : spec.step / scale}
        onChange={(step) =>
          set({ step: step && step > 0 ? Math.round(step * scale * 1000) / 1000 : undefined })
        }
      />
      {format === 'number' ? (
        <Checkbox
          label={`{${name}} mit Komma`}
          checked={spec.decimal === true}
          onChange={(decimal) => set({ decimal: decimal || undefined })}
        />
      ) : null}
    </fieldset>
  );
}

function CustomFields({ item, custom }: { item: TaskItem; custom: WordProblemTemplate }) {
  const warnings = taskWarnings(item.id);
  const errorAt = (path: string) =>
    warnings.find((warning) => warning.path === path && warning.severity === 'error')?.message;
  const update = (next: WordProblemTemplate) =>
    setTaskConfig(item.id, { custom: next } as Partial<WordProblemConfig>);

  return (
    <fieldset className="word-problem-custom">
      <legend>Eigener Text</legend>
      <p className="hint">
        Zahlen als Platzhalter {'{a}'} bis {'{f}'} schreiben. In der Rechnung steht z. B.{' '}
        {'{a} - {b}'}; im Antwortsatz ist {'{='} {'}'} das Ergebnis.
      </p>
      <CommitText
        label="Text"
        multiline
        value={custom.text}
        error={errorAt('custom.text')}
        onCommit={(text) => update({ ...custom, text })}
      />
      <CommitText
        label="Frage"
        value={custom.question}
        error={errorAt('custom.question')}
        onCommit={(question) => update({ ...custom, question })}
      />
      {custom.calcs.map((calc, index) => (
        <CommitText
          key={index}
          label={`Rechnung ${index + 1}`}
          value={calc}
          error={errorAt(`custom.calcs.${index}`)}
          onCommit={(source) =>
            update({
              ...custom,
              calcs: custom.calcs.map((entry, position) => (position === index ? source : entry)),
            })
          }
        />
      ))}
      <div className="button-row">
        <button
          type="button"
          disabled={custom.calcs.length >= 9}
          onClick={() =>
            update({ ...custom, calcs: [...custom.calcs, `{=${custom.calcs.length}}`] })
          }
        >
          Schritt hinzufügen
        </button>
        <button
          type="button"
          disabled={custom.calcs.length <= 1}
          onClick={() => update({ ...custom, calcs: custom.calcs.slice(0, -1) })}
        >
          Letzten Schritt entfernen
        </button>
      </div>
      <CommitText
        label="Antwortsatz"
        value={custom.answer}
        error={errorAt('custom.answer')}
        onCommit={(answer) => update({ ...custom, answer })}
      />
      {usedVars(custom).map((name) => (
        <VarFields key={name} name={name} template={custom} onChange={update} />
      ))}
    </fieldset>
  );
}

/** Einstellungen der Textaufgabe. */
export function WordProblemFields({ item }: { item: TaskItem }) {
  const config = item.config as WordProblemConfig;
  const display = item.display as WordProblemDisplay;
  const set = (patch: Partial<WordProblemConfig>) => setTaskConfig(item.id, patch);
  const template = config.template ?? 'random';
  const themes = config.themes?.length ? config.themes : [...WORD_PROBLEM_THEMES];
  const operations = config.operations ?? [];
  const current = item.resolved.find((cell) => cell.slot === 'template')?.value;

  const startEditing = () => {
    const source =
      (typeof current === 'string' ? templateById(current) : undefined) ??
      (template !== 'random' && template !== 'custom' ? templateById(template) : undefined) ??
      WORD_PROBLEM_TEMPLATES[0]!;
    set({
      template: 'custom',
      custom: { ...source, id: 'custom', title: 'Eigener Text', vars: { ...source.vars } },
    });
  };

  return (
    <>
      <label className="field">
        <span>Vorlage</span>
        <select
          aria-label="Vorlage"
          value={template}
          onChange={(event) => set({ template: event.target.value })}
        >
          <option value="random">Zufällig passend</option>
          {config.custom ? <option value="custom">Eigener Text</option> : null}
          {WORD_PROBLEM_THEMES.map((theme) => (
            <optgroup key={theme} label={THEME_LABEL[theme]}>
              {WORD_PROBLEM_TEMPLATES.filter((entry) => entry.theme === theme).map((entry) => (
                <option key={entry.id} value={entry.id}>
                  {entry.title}
                </option>
              ))}
            </optgroup>
          ))}
        </select>
      </label>

      {template === 'random' ? (
        <>
          <fieldset>
            <legend>Themen</legend>
            <div className="operation-choices">
              {WORD_PROBLEM_THEMES.map((theme) => (
                <Checkbox
                  key={theme}
                  label={THEME_LABEL[theme]}
                  checked={themes.includes(theme)}
                  onChange={(checked) => {
                    const next = checked
                      ? [...themes, theme]
                      : themes.filter((entry) => entry !== theme);
                    if (next.length > 0) set({ themes: next });
                  }}
                />
              ))}
            </div>
          </fieldset>
          <fieldset>
            <legend>Rechenarten</legend>
            <div className="operation-choices">
              {OPERATIONS.map((operation) => (
                <Checkbox
                  key={operation.value}
                  label={operation.label}
                  checked={operations.length === 0 || operations.includes(operation.value)}
                  onChange={(checked) => {
                    const all =
                      operations.length === 0 ? OPERATIONS.map((o) => o.value) : operations;
                    const next = checked
                      ? [...all, operation.value]
                      : all.filter((entry) => entry !== operation.value);
                    if (next.length > 0) set({ operations: [...new Set(next)] });
                  }}
                />
              ))}
            </div>
          </fieldset>
          <Select
            label="Schritte"
            value={String(config.steps ?? 'any')}
            options={[
              { value: '1', label: '1' },
              { value: '2', label: '2' },
              { value: 'any', label: 'beliebig' },
            ]}
            onChange={(value) => set({ steps: value === '1' ? 1 : value === '2' ? 2 : 'any' })}
          />
        </>
      ) : null}

      <Select
        label="Kommastellen"
        value={String(config.decimals ?? 0)}
        options={[
          { value: '0', label: 'keine' },
          { value: '1', label: '1' },
          { value: '2', label: '2' },
        ]}
        onChange={(value) => set({ decimals: value === '1' ? 1 : value === '2' ? 2 : 0 })}
      />

      {template === 'custom' && config.custom ? (
        <>
          <CustomFields item={item} custom={config.custom} />
          <div className="button-row">
            <button
              type="button"
              onClick={() =>
                set({
                  template: 'random',
                  custom: undefined,
                } as unknown as Partial<WordProblemConfig>)
              }
            >
              Zur Vorlage zurück
            </button>
          </div>
        </>
      ) : (
        <div className="button-row">
          <button type="button" onClick={startEditing}>
            Text bearbeiten
          </button>
        </div>
      )}

      <fieldset>
        <legend>Auf dem Arbeitsblatt</legend>
        <Select
          label="Frage"
          value={display.question ?? WORD_PROBLEM_DISPLAY_DEFAULTS.question}
          options={[
            { value: 'given', label: 'vorgegeben' },
            { value: 'line', label: 'Schreiblinie' },
          ]}
          onChange={(question) => setTaskDisplay(item.id, { question: question ?? 'given' })}
        />
        <Select
          label="Rechnung"
          value={display.calc ?? WORD_PROBLEM_DISPLAY_DEFAULTS.calc}
          options={[
            { value: 'line', label: 'Schreiblinie' },
            { value: 'noResult', label: 'ohne Ergebnis' },
            { value: 'given', label: 'vorgegeben' },
          ]}
          onChange={(calc) => setTaskDisplay(item.id, { calc: calc ?? 'line' })}
        />
        <Select
          label="Antwort"
          value={display.answer ?? WORD_PROBLEM_DISPLAY_DEFAULTS.answer}
          options={[
            { value: 'line', label: 'Schreiblinie' },
            { value: 'start', label: 'Satzanfang' },
            { value: 'given', label: 'vorgegeben' },
          ]}
          onChange={(answer) => setTaskDisplay(item.id, { answer: answer ?? 'line' })}
        />
        <Checkbox
          label="Platz für eine Zeichnung"
          checked={display.drawing ?? WORD_PROBLEM_DISPLAY_DEFAULTS.drawing}
          onChange={(drawing) => setTaskDisplay(item.id, { drawing })}
        />
        <Checkbox
          label="Rechenkaro"
          checked={display.grid ?? WORD_PROBLEM_DISPLAY_DEFAULTS.grid}
          onChange={(grid) => setTaskDisplay(item.id, { grid })}
        />
      </fieldset>
    </>
  );
}
