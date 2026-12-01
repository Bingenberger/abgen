import { describe, expect, it } from 'vitest';
import {
  createDocument,
  wordProblemTemplateSchema,
  type Cell,
  type TaskItem,
  type WordProblemConfig,
  type WordProblemTemplate,
} from '@abgen/model';
import { createRng } from '../rng.js';
import { generateTask } from '../tasks.js';
import { toPrintedUnit } from './format.js';
import { checkTemplate, drawProblem, wordProblemGenerator } from './generator.js';
import { templateById, WORD_PROBLEM_TEMPLATES } from './templates.js';

const capacity = { width: 170, height: 80 };

function config(patch: Partial<WordProblemConfig> = {}): WordProblemConfig {
  return { range: { min: 0, max: 100 }, taskType: 'text', template: 'random', ...patch };
}

const cell = (cells: Cell[], slot: string) => cells.find((entry) => entry.slot === slot);

function decimalsOk(value: number, format: string, decimals: number): boolean {
  if (format === 'euro') {
    const step = decimals === 0 ? 100 : decimals === 1 ? 10 : 1;
    return Math.abs(value / step - Math.round(value / step)) < 1e-6;
  }
  if (format === 'time' || format === 'duration') return Number.isInteger(value);
  const scaled = value * 10 ** decimals;
  return Math.abs(scaled - Math.round(scaled)) < 1e-6;
}

describe('Mitgelieferte Vorlagen', () => {
  it('sind genug, gültig und eindeutig', () => {
    expect(WORD_PROBLEM_TEMPLATES.length).toBeGreaterThanOrEqual(40);
    const ids = WORD_PROBLEM_TEMPLATES.map((template) => template.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const theme of ['sach', 'raetsel', 'zeit', 'geld'])
      expect(
        WORD_PROBLEM_TEMPLATES.filter((template) => template.theme === theme).length,
        theme,
      ).toBeGreaterThanOrEqual(10);
    expect(
      WORD_PROBLEM_TEMPLATES.filter((template) => template.calcs.length >= 2).length,
    ).toBeGreaterThanOrEqual(10);
    for (const template of WORD_PROBLEM_TEMPLATES) {
      expect(() => wordProblemTemplateSchema.parse(template), template.id).not.toThrow();
      expect(
        checkTemplate(template).filter((warning) => warning.severity === 'error'),
        template.id,
      ).toEqual([]);
    }
  });

  it('erfüllen über viele Würfe alle Bedingungen', () => {
    for (const template of WORD_PROBLEM_TEMPLATES) {
      for (const decimals of [0, 2] as const) {
        if (decimals === 0 && template.id.includes('cent')) continue;
        const max = [20, 100, 1000].find((candidate) => {
          try {
            drawProblem(
              template,
              config({ range: { min: 0, max: candidate }, decimals }),
              createRng('probe', template.id),
            );
            return true;
          } catch {
            return false;
          }
        });
        expect(max, `${template.id} ist in keinem Zahlenraum lösbar`).toBeDefined();
        for (let seed = 0; seed < 300; seed += 1) {
          const drawn = drawProblem(
            template,
            config({ range: { min: 0, max: max! }, decimals }),
            createRng(template.id, seed),
          );
          drawn.results.forEach((value, index) => {
            const format = drawn.resultFormats[index]!;
            expect(value, template.id).toBeGreaterThanOrEqual(0);
            expect(Number.isFinite(value), template.id).toBe(true);
            expect(decimalsOk(value, format, decimals), `${template.id}: ${value}`).toBe(true);
            if (format === 'time') expect(value).toBeLessThan(1440);
            else expect(toPrintedUnit(value, format), template.id).toBeLessThanOrEqual(max!);
          });
        }
      }
    }
  });
});

describe('Textaufgaben würfeln', () => {
  it('findet im Zahlenraum 20 mit Plus und Minus viele Vorlagen', () => {
    const used = new Set<string>();
    for (let seed = 0; seed < 200; seed += 1) {
      const cells = wordProblemGenerator.generate(
        config({ range: { min: 0, max: 20 }, operations: ['add', 'sub'] }),
        createRng('zr20', seed),
        capacity,
      );
      used.add(String(cell(cells, 'template')?.value));
    }
    expect(used.size).toBeGreaterThanOrEqual(12);
  });

  it('ist reproduzierbar und hält eine gewählte Vorlage', () => {
    const first = wordProblemGenerator.generate(config(), createRng('x', 1), capacity);
    expect(wordProblemGenerator.generate(config(), createRng('x', 1), capacity)).toEqual(first);
    const chosen = wordProblemGenerator.generate(
      config({ template: 'geld-buch' }),
      createRng('x', 2),
      capacity,
    );
    expect(cell(chosen, 'template')?.value).toBe('geld-buch');
    expect(templateById('geld-buch')?.theme).toBe('geld');
  });

  it('füllt einen eigenen Text', () => {
    const custom: WordProblemTemplate = {
      id: 'custom',
      theme: 'sach',
      title: 'Eigener Text',
      text: 'Ali hat {a} Murmeln und bekommt {b} dazu.',
      question: 'Wie viele Murmeln hat Ali jetzt?',
      calcs: ['{a} + {b}'],
      answer: 'Ali hat {=} Murmeln.',
      vars: {},
    };
    const cells = wordProblemGenerator.generate(
      config({ range: { min: 0, max: 20 }, template: 'custom', custom }),
      createRng('c', 1),
      capacity,
    );
    const text = String(cell(cells, 'text')?.value);
    expect(text).not.toContain('{');
    const [a, b] = text.match(/\d+/gu)!.map(Number);
    expect(cell(cells, 'result')?.value).toBe(String(a! + b!));
    expect(cell(cells, 'result')?.role).toBe('solution');
    expect(cell(cells, 'answer')?.value).toBe('Ali hat {=1} Murmeln.');
    expect(cell(cells, 'calc0.expr')?.value).toBe(`${a} + ${b}`);
    expect(cell(cells, 'calc0.result')?.value).toBe(String(a! + b!));
  });

  it('rechnet auch ganz feste Texte', () => {
    const cells = wordProblemGenerator.generate(
      config({
        template: 'custom',
        custom: {
          id: 'custom',
          theme: 'sach',
          title: 'fest',
          text: 'Tom hat 3 Äpfel und bekommt 2 dazu.',
          question: 'Wie viele?',
          calcs: ['3 + 2'],
          answer: 'Tom hat {=} Äpfel.',
          vars: {},
        },
      }),
      createRng('f', 1),
      capacity,
    );
    expect(cell(cells, 'result')?.value).toBe('5');
  });

  it('verweist in Schritt 2 auf Schritt 1', () => {
    const cells = wordProblemGenerator.generate(
      config({ template: 'sach-turnhalle' }),
      createRng('t', 1),
      capacity,
    );
    expect(String(cell(cells, 'calc1.expr')?.value)).toContain('{=1}');
    expect(cell(cells, 'calc1.result')).toBeDefined();
  });

  it('nimmt Cent-Beträge nur mit Kommastellen', () => {
    let cents = 0;
    for (let seed = 0; seed < 100; seed += 1) {
      const whole = drawProblem(
        templateById('geld-buch')!,
        config({ decimals: 0 }),
        createRng('e', seed),
      );
      for (const value of Object.values(whole.vars)) expect(value % 100).toBe(0);
      const fine = drawProblem(
        templateById('geld-buch')!,
        config({ decimals: 2 }),
        createRng('e', seed),
      );
      if (Object.values(fine.vars).some((value) => value % 100 !== 0)) cents += 1;
    }
    expect(cents).toBeGreaterThan(0);
  });

  it('nimmt Cent-Vorlagen ohne Kommastellen nicht', () => {
    expect(() =>
      drawProblem(templateById('geld-cent-aepfel')!, config({ decimals: 0 }), createRng('c', 1)),
    ).toThrow();
  });
});

describe('Eigene Texte prüfen', () => {
  const base: WordProblemTemplate = {
    id: 'custom',
    theme: 'sach',
    title: 'Eigener Text',
    text: 'Ali hat {a}.',
    question: '?',
    calcs: ['{a} + 1'],
    answer: '{=}',
    vars: {},
  };
  const errors = (custom: WordProblemTemplate) =>
    wordProblemGenerator
      .validate(config({ template: 'custom', custom }))
      .filter((warning) => warning.severity === 'error');

  it('meldet kaputte Rechnungen mit Pfad', () => {
    expect(errors({ ...base, calcs: ['{a} +'] }).map((w) => w.path)).toEqual(['custom.calcs.0']);
    expect(errors({ ...base, calcs: ['{=2}', '{a}'] }).map((w) => w.path)).toEqual([
      'custom.calcs.0',
    ]);
    expect(errors({ ...base, calcs: ['{=}'] }).map((w) => w.path)).toEqual(['custom.calcs.0']);
  });

  it('meldet keine Folgefehler hinter einer kaputten Rechnung', () => {
    expect(
      errors({
        ...base,
        calcs: ['{a} +', '{b} - {=1}'],
        vars: { b: { format: 'euro' } },
      }).map((w) => w.path),
    ).toEqual(['custom.calcs.0']);
  });

  it('meldet unbekannte Platzhalter in den Texten', () => {
    expect(errors({ ...base, text: 'Ali hat {g}.' }).map((w) => w.path)).toEqual(['custom.text']);
    expect(errors({ ...base, answer: 'Ali hat {=3}.' }).map((w) => w.path)).toEqual([
      'custom.answer',
    ]);
  });

  it('erzeugt bei Fehlern nichts, aber mit Warnung', () => {
    const document_ = createDocument({ seed: 7, now: new Date(0) });
    const item = {
      id: 'it-wp',
      type: 'task',
      kind: 'wordProblem',
      mode: 'generated',
      x: 0,
      y: 0,
      width: 170,
      height: 80,
      rotation: 0,
      locked: false,
      config: config({ template: 'custom', custom: { ...base, calcs: ['{a} +'] } }),
      generator: { version: 'wordProblem@1.0.0', reseed: 0 },
      resolved: [],
      display: {},
    } as TaskItem;
    const result = generateTask(document_, item);
    expect(result.cells).toEqual([]);
    expect(result.warnings.some((w) => w.path === 'custom.calcs.0')).toBe(true);
  });
});

describe('Sinnvolle Zahlen (Prüfung)', () => {
  const draws = (id: string, patch: Partial<WordProblemConfig>, count = 200) =>
    Array.from({ length: count }, (_, seed) =>
      drawProblem(templateById(id)!, config(patch), createRng('plausibel', id, seed)),
    );

  it('Division geht auch mit Kommastellen auf, wenn nichts Kommafähiges vorkommt', () => {
    for (const id of ['sach-tische', 'sach-kekse', 'raetsel-haelfte', 'raetsel-verdoppeln'])
      for (const drawn of draws(id, { decimals: 1 }))
        for (const value of drawn.results) expect(Number.isInteger(value), id).toBe(true);
  });

  it('bleibt bei Kindern, Büchern und Preisen im Alltag', () => {
    const big = { range: { min: 0, max: 1000 } };
    for (const id of [
      'sach-bus',
      'sach-turnhalle',
      'sach-buecher',
      'sach-kekse',
      'sach-tische',
      'sach-sticker',
    ])
      for (const drawn of draws(id, big, 100))
        for (const value of Object.values(drawn.vars)) expect(value, id).toBeLessThanOrEqual(100);
    for (const id of [
      'geld-buch',
      'geld-vergleich',
      'geld-rueckgeld',
      'geld-sparen',
      'geld-taschengeld',
    ])
      for (const drawn of draws(id, big, 100))
        for (const value of Object.values(drawn.vars)) expect(value, id).toBeLessThanOrEqual(10000);
    const paid = new Set(draws('geld-rueckgeld', big, 200).map((drawn) => drawn.vars.b));
    for (const value of paid) expect([500, 1000, 2000, 5000]).toContain(value);
  });

  it('hat weder „1 Murmeln“ noch Ergebnis 0', () => {
    for (const template of WORD_PROBLEM_TEMPLATES)
      for (const max of [20, 100, 1000]) {
        let drawn;
        try {
          drawn = draws(template.id, { range: { min: 0, max } }, 60);
        } catch {
          continue;
        }
        for (const problem of drawn) {
          for (const [name, value] of Object.entries(problem.vars))
            if (problem.varFormats[name] === 'number')
              expect(value, `${template.id} {${name}}`).not.toBe(1);
          problem.results.forEach((value, index) => {
            expect(value, `${template.id} Ergebnis ${index + 1}`).not.toBe(0);
            if (problem.resultFormats[index] === 'number')
              expect(value, `${template.id} Ergebnis ${index + 1}`).not.toBe(1);
          });
        }
      }
  });

  it('Eierkartons haben 6 oder 10 Plätze', () => {
    const sizes = new Set(draws('sach-eier', {}).map((drawn) => drawn.vars.a));
    expect([...sizes].sort((a, b) => a! - b!)).toEqual([6, 10]);
  });
});
