import { describe, expect, it } from 'vitest';
import {
  evaluate,
  ExpressionError,
  formatOf,
  operationsOf,
  parseExpression as parse,
  printExpression,
  refsOf,
  varsOf,
} from './expression.js';
import { formatValue, toPrintedUnit } from './format.js';

describe('Ausdrücke', () => {
  it('rechnet Punkt vor Strich und Klammern', () => {
    expect(evaluate(parse('{a} - {b} * 2'), { a: 10, b: 3 }, [])).toBe(4);
    expect(evaluate(parse('({a} − {b}) · 2'), { a: 10, b: 3 }, [])).toBe(14);
    expect(evaluate(parse('{a} : {b}'), { a: 12, b: 4 }, [])).toBe(3);
    expect(evaluate(parse('{a} ÷ 2 × 3'), { a: 12 }, [])).toBe(18);
    expect(evaluate(parse('2,5 + 1'), {}, [])).toBe(3.5);
  });

  it('kennt Ergebnisse früherer Schritte', () => {
    expect(evaluate(parse('{=1} + {a}'), { a: 2 }, [5])).toBe(7);
    expect(evaluate(parse('{=}'), {}, [1, 7])).toBe(7);
    expect(refsOf(parse('{=1} + {=}'))).toEqual([1, 'last']);
    expect(varsOf(parse('{a} + {b} - {a}'))).toEqual(['a', 'b']);
    expect(operationsOf(parse('{a} + {b} * 2'))).toEqual(['add', 'mul']);
  });

  it('meldet kaputte Eingaben', () => {
    for (const source of ['{a} +', '({a}', '{a} § 2', '', '{g}', '{a}{b}'])
      expect(() => parse(source), source).toThrow(ExpressionError);
  });
});

describe('Formate', () => {
  it('leitet das Format des Ergebnisses ab', () => {
    expect(formatOf(parse('{a} - {b}'), { a: 'euro', b: 'euro' }, [])).toBe('euro');
    expect(formatOf(parse('{a} * 3'), { a: 'euro' }, [])).toBe('euro');
    expect(formatOf(parse('{a} : {b}'), { a: 'euro', b: 'euro' }, [])).toBe('number');
    expect(formatOf(parse('{a} + {b}'), { a: 'time', b: 'duration' }, [])).toBe('time');
    expect(formatOf(parse('{a} - {b}'), { a: 'time', b: 'time' }, [])).toBe('duration');
    expect(formatOf(parse('{=1} + {a}'), { a: 'euro' }, ['euro'])).toBe('euro');
    expect(() => formatOf(parse('{a} + {b}'), { a: 'euro', b: 'number' }, [])).toThrow(
      ExpressionError,
    );
    expect(() => formatOf(parse('{a} + {b}'), { a: 'time', b: 'time' }, [])).toThrow(
      ExpressionError,
    );
  });

  it('druckt Werte deutsch', () => {
    expect(formatValue(600, 'euro', 0)).toBe('6 €');
    expect(formatValue(250, 'euro', 2)).toBe('2,50 €');
    expect(formatValue(930, 'time', 0)).toBe('15:30 Uhr');
    expect(formatValue(425, 'time', 0)).toBe('7:05 Uhr');
    expect(formatValue(75, 'duration', 0)).toBe('1 h 15 min');
    expect(formatValue(45, 'duration', 0)).toBe('45 min');
    expect(formatValue(120, 'duration', 0)).toBe('2 h');
    expect(formatValue(2.5, 'number', 1)).toBe('2,5');
    expect(formatValue(1234, 'number', 0)).toBe('1234');
    expect(toPrintedUnit(250, 'euro')).toBe(2.5);
    expect(toPrintedUnit(45, 'duration')).toBe(45);
  });

  it('druckt Rechnungen mit Werten und Ergebnisbezügen', () => {
    expect(
      printExpression(parse('{a} - {b}'), { a: 1400, b: 600 }, { a: 'euro', b: 'euro' }, 0),
    ).toBe('14 € − 6 €');
    expect(printExpression(parse('{=1} : {a}'), { a: 2 }, {}, 0, [8])).toBe('{=1} : 2');
    expect(printExpression(parse('({a} + 2) * 3'), { a: 4 }, {}, 0)).toBe('(4 + 2) · 3');
    expect(printExpression(parse('{=} + 1'), {}, {}, 0, [3, 4])).toBe('{=2} + 1');
  });
});
