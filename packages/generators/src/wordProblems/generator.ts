import {
  WORD_PROBLEM_THEMES,
  type Cell,
  type ValueFormat,
  type WordProblemConfig,
  type WordProblemTemplate,
} from '@abgen/model';
import type { TaskGenerator, Warning } from '../contract.js';
import type { Rng } from '../rng.js';
import { attempt, checkBaseConfig, ImpossibleConfiguration, warn } from '../blocks.js';
import {
  evaluate,
  ExpressionError,
  formatOf,
  operationsOf,
  parseExpression,
  printExpression,
  refsOf,
  varsOf,
  type Expr,
} from './expression.js';
import { formatValue, toPrintedUnit } from './format.js';
import { templateById, WORD_PROBLEM_TEMPLATES } from './templates.js';

/** Versuche je Vorlage, bevor sie als unpassend gilt. */
const ATTEMPTS_PER_TEMPLATE = 2000;
const PLACEHOLDER = /\{([^{}]*)\}/gu;

export interface DrawnProblem {
  template: WordProblemTemplate;
  vars: Record<string, number>;
  varFormats: Record<string, ValueFormat>;
  results: number[];
  resultFormats: ValueFormat[];
  exprs: Expr[];
  decimals: 0 | 1 | 2;
}

const decimalsOf = (config: WordProblemConfig): 0 | 1 | 2 =>
  config.decimals === 1 || config.decimals === 2 ? config.decimals : 0;

/** Platzhalter, die in Texten und Rechnungen einer Vorlage vorkommen. */
function usedVars(template: WordProblemTemplate): string[] {
  const names = new Set<string>();
  for (const source of [template.text, template.question, template.answer, ...template.calcs])
    for (const match of source.matchAll(PLACEHOLDER))
      if (/^[a-f]$/u.test(match[1]!.trim())) names.add(match[1]!.trim());
  return [...names].sort();
}

interface VarPlan {
  name: string;
  format: ValueFormat;
  /** Feste Auswahl (gespeicherte Einheit), sonst min/max/step. */
  values?: number[];
  /** Kleinster/größter Wert und Schritt in gespeicherter Einheit. */
  min: number;
  max: number;
  step: number;
}

function planVars(template: WordProblemTemplate, config: WordProblemConfig): VarPlan[] {
  const decimals = decimalsOf(config);
  return usedVars(template).map((name) => {
    const spec = template.vars[name] ?? {};
    const format = spec.format ?? 'number';
    const scale = format === 'euro' ? 100 : 1;
    if (spec.values) {
      const values = spec.values
        .filter((value) => format === 'time' || value <= config.range.max)
        .map((value) => Math.round(value * scale * 1e6) / 1e6);
      return { name, format, values, min: 0, max: 0, step: 1 };
    }
    if (format === 'time') {
      return { name, format, min: spec.min ?? 480, max: spec.max ?? 1080, step: spec.step ?? 5 };
    }
    const defaultStep =
      format === 'euro'
        ? [100, 10, 1][decimals]!
        : format === 'duration'
          ? 5
          : spec.decimal
            ? 10 ** -decimals
            : 1;
    const step = spec.step ?? defaultStep;
    const max = Math.min(spec.max ?? config.range.max, config.range.max) * scale;
    const min = Math.max((spec.min ?? config.range.min) * scale, step);
    return { name, format, min, max, step };
  });
}

function drawValue(plan: VarPlan, rng: Rng): number | null {
  if (plan.values) return plan.values.length > 0 ? rng.pick(plan.values) : null;
  const first = Math.ceil(plan.min / plan.step - 1e-9);
  const last = Math.floor(plan.max / plan.step + 1e-9);
  if (last < first) return null;
  return Number((rng.int(first, last) * plan.step).toFixed(6));
}

function fitsDecimals(value: number, format: ValueFormat, decimals: 0 | 1 | 2): boolean {
  if (format === 'euro') {
    const step = [100, 10, 1][decimals]!;
    return Math.abs(value / step - Math.round(value / step)) < 1e-6;
  }
  if (format === 'time' || format === 'duration') return Math.abs(value - Math.round(value)) < 1e-6;
  const scaled = value * 10 ** decimals;
  return Math.abs(scaled - Math.round(scaled)) < 1e-6;
}

/** Einmal würfeln und prüfen; `null`, wenn eine Bedingung verletzt ist. */
function tryDraw(
  template: WordProblemTemplate,
  config: WordProblemConfig,
  plans: VarPlan[],
  exprs: Expr[],
  varFormats: Record<string, ValueFormat>,
  resultFormats: ValueFormat[],
  rng: Rng,
  decimalSteps: readonly boolean[],
): DrawnProblem | null {
  const decimals = decimalsOf(config);
  // Mit Platzhaltern wird gewürfelt: dann keine „1 Murmeln“ und kein Ergebnis 0.
  const drawn = plans.length > 0;
  const vars: Record<string, number> = {};
  for (const plan of plans) {
    const value = drawValue(plan, rng);
    if (value === null || !fitsDecimals(value, plan.format, decimals)) return null;
    if (drawn && plan.format === 'number' && value === 1) return null;
    vars[plan.name] = value;
  }
  const results: number[] = [];
  for (const [index, expr] of exprs.entries()) {
    const raw = evaluate(expr, vars, results);
    const value = Number(raw.toFixed(6));
    const format = resultFormats[index]!;
    if (!Number.isFinite(value) || value < 0) return null;
    if (drawn && (value === 0 || (format === 'number' && value === 1))) return null;
    // Zahlen ohne Kommafähiges in der Rechnung bleiben ganz (Division geht auf).
    const places = format === 'number' && !decimalSteps[index] ? 0 : decimals;
    if (!fitsDecimals(value, format, places)) return null;
    if (format === 'time' ? value >= 1440 : toPrintedUnit(value, format) > config.range.max)
      return null;
    results.push(value);
  }
  return { template, vars, varFormats, results, resultFormats, exprs, decimals };
}

/** Zahlen für eine Vorlage würfeln, bis alle Bedingungen stimmen. */
export function drawProblem(
  template: WordProblemTemplate,
  config: WordProblemConfig,
  rng: Rng,
  attempts = ATTEMPTS_PER_TEMPLATE,
): DrawnProblem {
  const exprs = template.calcs.map((source) => parseExpression(source));
  const plans = planVars(template, config);
  const varFormats = Object.fromEntries(plans.map((plan) => [plan.name, plan.format]));
  const resultFormats: ValueFormat[] = [];
  for (const expr of exprs) resultFormats.push(formatOf(expr, varFormats, resultFormats));
  // Darf ein Schritt Kommazahlen ergeben? Nur mit kommafähigem Platzhalter, Kommazahl
  // in der Rechnung oder Bezug auf einen solchen Schritt.
  const decimalSteps: boolean[] = [];
  for (const [index, expr] of exprs.entries()) {
    const fromVars = varsOf(expr).some((name) => template.vars[name]?.decimal === true);
    const fromLiterals = /\d[.,]\d/u.test(template.calcs[index]!);
    const fromRefs = refsOf(expr).some(
      (ref) => decimalSteps[(ref === 'last' ? index : ref) - 1] === true,
    );
    decimalSteps.push(fromVars || fromLiterals || fromRefs);
  }
  return attempt(
    () => tryDraw(template, config, plans, exprs, varFormats, resultFormats, rng, decimalSteps),
    'Mit diesen Vorgaben lässt sich keine Textaufgabe bilden',
    attempts,
  );
}

/** Platzhalter `{a}` … ersetzen; Ergebnisbezüge werden zu `{=k}`. */
function fill(source: string, drawn: DrawnProblem): string {
  return source.replace(PLACEHOLDER, (whole, inner: string) => {
    const name = inner.trim();
    if (/^[a-f]$/u.test(name))
      return formatValue(drawn.vars[name] ?? 0, drawn.varFormats[name] ?? 'number', drawn.decimals);
    if (name === '=') return `{=${drawn.results.length}}`;
    if (/^=[1-9]$/u.test(name)) return `{${name}}`;
    return whole;
  });
}

/** Zellen einer gewürfelten Textaufgabe. */
export function problemCells(drawn: DrawnProblem, templateId: string): Cell[] {
  const { template, results, resultFormats, decimals } = drawn;
  const cells: Cell[] = [
    { slot: 'template', value: templateId, role: 'given' },
    { slot: 'text', value: fill(template.text, drawn), role: 'given' },
    { slot: 'question', value: fill(template.question, drawn), role: 'given' },
  ];
  drawn.exprs.forEach((expr, index) => {
    cells.push({
      slot: `calc${index}.expr`,
      value: printExpression(expr, drawn.vars, drawn.varFormats, decimals, results.slice(0, index)),
      role: 'given',
    });
    cells.push({
      slot: `calc${index}.result`,
      value: formatValue(results[index]!, resultFormats[index]!, decimals),
      role: 'solution',
    });
  });
  cells.push({ slot: 'answer', value: fill(template.answer, drawn), role: 'given' });
  const last = results.length - 1;
  cells.push({
    slot: 'result',
    value: formatValue(results[last]!, resultFormats[last]!, decimals),
    role: 'solution',
  });
  return cells;
}

/** Passt eine Vorlage zu den Filtern von „Zufällig passend“? */
export function fitsFilter(template: WordProblemTemplate, config: WordProblemConfig): boolean {
  const themes = config.themes?.length ? config.themes : [...WORD_PROBLEM_THEMES];
  if (!themes.includes(template.theme)) return false;
  const steps = config.steps ?? 'any';
  if (steps !== 'any' && template.calcs.length !== steps) return false;
  if (config.operations?.length) {
    const allowed = config.operations;
    for (const source of template.calcs) {
      try {
        if (!operationsOf(parseExpression(source)).every((op) => allowed.includes(op)))
          return false;
      } catch {
        return false;
      }
    }
  }
  return true;
}

/** Fehler einer (eigenen) Vorlage, Pfade unter `custom.`. */
export function checkTemplate(template: WordProblemTemplate, prefix = 'custom'): Warning[] {
  const warnings: Warning[] = [];
  const steps = template.calcs.length;
  const checkText = (key: 'text' | 'question' | 'answer', allowRefs: boolean) => {
    for (const match of template[key].matchAll(PLACEHOLDER)) {
      const name = match[1]!.trim();
      if (/^[a-f]$/u.test(name)) continue;
      if (allowRefs && (name === '=' || (/^=[1-9]$/u.test(name) && Number(name.slice(1)) <= steps)))
        continue;
      warnings.push(warn(`${prefix}.${key}`, `Unbekannter Platzhalter {${name}}.`, 'error'));
      return;
    }
  };
  checkText('text', false);
  checkText('question', false);
  checkText('answer', true);

  const plans = usedVars(template);
  const varFormats: Record<string, ValueFormat> = Object.fromEntries(
    plans.map((name) => [name, template.vars[name]?.format ?? 'number']),
  );
  // Format je Schritt; `null` = Schritt fehlerhaft, dahinter keine Folgefehler melden.
  const resultFormats: (ValueFormat | null)[] = [];
  template.calcs.forEach((source, index) => {
    const path = `${prefix}.calcs.${index}`;
    try {
      const expr = parseExpression(source);
      const steps = refsOf(expr).map((ref) => (ref === 'last' ? index : ref));
      for (const step of steps) {
        if (step < 1 || step > index) {
          throw new ExpressionError(
            index === 0
              ? 'Im ersten Schritt gibt es noch kein Ergebnis.'
              : `Hier gibt es erst die Ergebnisse {=1} bis {=${index}}.`,
            0,
          );
        }
      }
      if (steps.some((step) => resultFormats[step - 1] === null)) {
        resultFormats.push(null);
        return;
      }
      resultFormats.push(
        formatOf(
          expr,
          varFormats,
          resultFormats.map((format) => format ?? 'number'),
        ),
      );
    } catch (error) {
      if (!(error instanceof ExpressionError)) throw error;
      warnings.push(warn(path, `Rechnung ${index + 1}: ${error.message}`, 'error'));
      resultFormats.push(null);
    }
  });
  return warnings;
}

function chosenTemplate(config: WordProblemConfig): WordProblemTemplate | undefined {
  if (config.template === 'custom') return config.custom;
  if (config.template && config.template !== 'random') return templateById(config.template);
  return undefined;
}

/**
 * Textaufgabe: Vorlage wählen (zufällig passend, bestimmte oder eigene), Zahlen
 * würfeln, Text/Frage/Rechnungen/Antwortsatz als Zellen ablegen.
 */
export const wordProblemGenerator: TaskGenerator<WordProblemConfig> = {
  kind: 'wordProblem',
  version: '1.0.0',

  generate(config, rng): Cell[] {
    const fixed = chosenTemplate(config);
    if (fixed)
      return problemCells(
        drawProblem(fixed, config, rng),
        config.template === 'custom' ? 'custom' : fixed.id,
      );

    const candidates = rng.shuffle(WORD_PROBLEM_TEMPLATES.filter((t) => fitsFilter(t, config)));
    for (const template of candidates) {
      try {
        return problemCells(drawProblem(template, config, rng, 300), template.id);
      } catch (error) {
        if (!(error instanceof ImpossibleConfiguration)) throw error;
      }
    }
    throw new ImpossibleConfiguration('Mit diesen Vorgaben lässt sich keine Textaufgabe bilden');
  },

  validate(config) {
    const warnings = checkBaseConfig(config);
    if (config.template === 'custom') {
      if (!config.custom) warnings.push(warn('custom', 'Der eigene Text fehlt.', 'error'));
      else warnings.push(...checkTemplate(config.custom));
    } else if (config.template && config.template !== 'random' && !templateById(config.template)) {
      warnings.push(warn('template', 'Diese Vorlage gibt es nicht mehr.', 'error'));
    }
    return warnings;
  },
};
