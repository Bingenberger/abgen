import type { Operation, ValueFormat } from '@abgen/model';
import { formatValue } from './format.js';

/** Fehler in einer Rechnung; `position` zeigt auf die Stelle im Text. */
export class ExpressionError extends Error {
  constructor(
    message: string,
    readonly position: number,
  ) {
    super(message);
    this.name = 'ExpressionError';
  }
}

export type Expr =
  | { kind: 'num'; value: number }
  | { kind: 'var'; name: string }
  | { kind: 'ref'; step: number | 'last' }
  | { kind: 'op'; op: Operation; left: Expr; right: Expr; paren?: boolean };

type Token =
  | { type: 'num'; value: number; at: number }
  | { type: 'var'; name: string; at: number }
  | { type: 'ref'; step: number | 'last'; at: number }
  | { type: 'op'; op: Operation; at: number }
  | { type: '(' | ')'; at: number };

const OPERATOR_INPUT: Record<string, Operation> = {
  '+': 'add',
  '-': 'sub',
  '−': 'sub',
  '–': 'sub',
  '*': 'mul',
  '·': 'mul',
  '×': 'mul',
  x: 'mul',
  ':': 'div',
  '/': 'div',
  '÷': 'div',
};

export const OPERATOR_PRINT: Record<Operation, string> = { add: '+', sub: '−', mul: '·', div: ':' };

function tokenize(source: string): Token[] {
  const tokens: Token[] = [];
  let index = 0;
  while (index < source.length) {
    const char = source[index]!;
    if (/\s/u.test(char)) {
      index += 1;
      continue;
    }
    if (char === '{') {
      const end = source.indexOf('}', index);
      if (end < 0) throw new ExpressionError('Geschweifte Klammer wird nicht geschlossen', index);
      const inner = source.slice(index + 1, end).trim();
      if (/^[a-f]$/u.test(inner)) tokens.push({ type: 'var', name: inner, at: index });
      else if (inner === '=') tokens.push({ type: 'ref', step: 'last', at: index });
      else if (/^=[1-9]$/u.test(inner))
        tokens.push({ type: 'ref', step: Number(inner.slice(1)), at: index });
      else throw new ExpressionError(`Unbekannter Platzhalter {${inner}}`, index);
      index = end + 1;
      continue;
    }
    const number = /^\d+(?:[.,]\d+)?/u.exec(source.slice(index));
    if (number) {
      tokens.push({ type: 'num', value: Number(number[0].replace(',', '.')), at: index });
      index += number[0].length;
      continue;
    }
    if (char === '(' || char === ')') {
      tokens.push({ type: char, at: index });
      index += 1;
      continue;
    }
    const op = OPERATOR_INPUT[char];
    if (op) {
      tokens.push({ type: 'op', op, at: index });
      index += 1;
      continue;
    }
    throw new ExpressionError(`Unbekanntes Zeichen „${char}“`, index);
  }
  return tokens;
}

/** Rechnung lesen: Punkt vor Strich, Klammern, Platzhalter, Ergebnisbezüge. */
export function parseExpression(source: string): Expr {
  const tokens = tokenize(source);
  let position = 0;
  const peek = () => tokens[position];
  const end = () => source.length;

  function primary(): Expr {
    const token = peek();
    if (!token) throw new ExpressionError('Rechnung endet zu früh', end());
    position += 1;
    if (token.type === 'num') return { kind: 'num', value: token.value };
    if (token.type === 'var') return { kind: 'var', name: token.name };
    if (token.type === 'ref') return { kind: 'ref', step: token.step };
    if (token.type === '(') {
      const inner = sum();
      const close = peek();
      if (close?.type !== ')')
        throw new ExpressionError('Klammer wird nicht geschlossen', close?.at ?? end());
      position += 1;
      return inner.kind === 'op' ? { ...inner, paren: true } : inner;
    }
    throw new ExpressionError('Hier fehlt eine Zahl', token.at);
  }

  function product(): Expr {
    let left = primary();
    for (;;) {
      const token = peek();
      if (token?.type !== 'op' || (token.op !== 'mul' && token.op !== 'div')) return left;
      position += 1;
      left = { kind: 'op', op: token.op, left, right: primary() };
    }
  }

  function sum(): Expr {
    let left = product();
    for (;;) {
      const token = peek();
      if (token?.type !== 'op' || (token.op !== 'add' && token.op !== 'sub')) return left;
      position += 1;
      left = { kind: 'op', op: token.op, left, right: product() };
    }
  }

  if (tokens.length === 0) throw new ExpressionError('Die Rechnung ist leer', 0);
  const expr = sum();
  const rest = peek();
  if (rest) throw new ExpressionError('Hier fehlt ein Rechenzeichen', rest.at);
  return expr;
}

function refIndex(step: number | 'last', results: readonly unknown[]): number {
  return step === 'last' ? results.length - 1 : step - 1;
}

/** Ausdruck ausrechnen. */
export function evaluate(
  expr: Expr,
  vars: Readonly<Record<string, number>>,
  results: readonly number[],
): number {
  switch (expr.kind) {
    case 'num':
      return expr.value;
    case 'var': {
      const value = vars[expr.name];
      if (value === undefined) throw new ExpressionError(`{${expr.name}} hat keinen Wert`, 0);
      return value;
    }
    case 'ref': {
      const value = results[refIndex(expr.step, results)];
      if (value === undefined) throw new ExpressionError('Ergebnis gibt es noch nicht', 0);
      return value;
    }
    case 'op': {
      const left = evaluate(expr.left, vars, results);
      const right = evaluate(expr.right, vars, results);
      if (expr.op === 'add') return left + right;
      if (expr.op === 'sub') return left - right;
      if (expr.op === 'mul') return left * right;
      return right === 0 ? Number.NaN : left / right;
    }
  }
}

function walk(expr: Expr, visit: (node: Expr) => void): void {
  visit(expr);
  if (expr.kind === 'op') {
    walk(expr.left, visit);
    walk(expr.right, visit);
  }
}

export function varsOf(expr: Expr): string[] {
  const names: string[] = [];
  walk(expr, (node) => {
    if (node.kind === 'var' && !names.includes(node.name)) names.push(node.name);
  });
  return names;
}

export function refsOf(expr: Expr): (number | 'last')[] {
  const refs: (number | 'last')[] = [];
  walk(expr, (node) => {
    if (node.kind === 'ref') refs.push(node.step);
  });
  return refs;
}

export function operationsOf(expr: Expr): Operation[] {
  const ops: Operation[] = [];
  walk(expr, (node) => {
    if (node.kind === 'op' && !ops.includes(node.op)) ops.push(node.op);
  });
  return ops;
}

const mismatch = () => new ExpressionError('Diese Werte passen in der Rechnung nicht zusammen', 0);

function combine(op: Operation, left: ValueFormat, right: ValueFormat): ValueFormat {
  if (left === 'number' && right === 'number') return 'number';
  const pair = `${left}${OPERATOR_PRINT[op]}${right}`;
  switch (pair) {
    case 'euro+euro':
    case 'euro−euro':
    case 'euro·number':
    case 'number·euro':
    case 'euro:number':
      return 'euro';
    case 'euro:euro':
    case 'duration:duration':
      return 'number';
    case 'time+duration':
    case 'duration+time':
    case 'time−duration':
      return 'time';
    case 'time−time':
    case 'duration+duration':
    case 'duration−duration':
    case 'duration·number':
    case 'number·duration':
    case 'duration:number':
      return 'duration';
    default:
      throw mismatch();
  }
}

/** Format des Ergebnisses (Euro − Euro = Euro, Uhrzeit − Uhrzeit = Dauer …). */
export function formatOf(
  expr: Expr,
  varFormats: Readonly<Record<string, ValueFormat>>,
  resultFormats: readonly ValueFormat[],
): ValueFormat {
  switch (expr.kind) {
    case 'num':
      return 'number';
    case 'var':
      return varFormats[expr.name] ?? 'number';
    case 'ref':
      return resultFormats[refIndex(expr.step, resultFormats)] ?? 'number';
    case 'op':
      return combine(
        expr.op,
        formatOf(expr.left, varFormats, resultFormats),
        formatOf(expr.right, varFormats, resultFormats),
      );
  }
}

/**
 * Rechnung drucken: Platzhalter durch formatierte Werte ersetzt, Rechenzeichen
 * `+ − · :`; Ergebnisbezüge bleiben als `{=k}` (k ab 1) für den Renderer stehen.
 */
export function printExpression(
  expr: Expr,
  vars: Readonly<Record<string, number>>,
  varFormats: Readonly<Record<string, ValueFormat>>,
  decimals: 0 | 1 | 2,
  results: readonly unknown[] = [],
): string {
  const print = (node: Expr): string => {
    switch (node.kind) {
      case 'num':
        return formatValue(node.value, 'number', 2);
      case 'var':
        return formatValue(vars[node.name] ?? 0, varFormats[node.name] ?? 'number', decimals);
      case 'ref':
        return `{=${refIndex(node.step, results) + 1}}`;
      case 'op': {
        const text = `${print(node.left)} ${OPERATOR_PRINT[node.op]} ${print(node.right)}`;
        return node.paren ? `(${text})` : text;
      }
    }
  };
  return print(expr);
}
