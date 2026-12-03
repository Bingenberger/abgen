import { describe, expect, it } from 'vitest';
import type { CalcLineConfig, Cell } from '@abgen/model';
import { createRng } from '../rng.js';
import { ImpossibleConfiguration } from '../blocks.js';
import {
  allowedSeconds,
  calcLineGenerator,
  allowedStrategies,
  calcLinePath,
  normalizeCalcLineConfig,
  type CalcLineStrategy,
} from './calcLine.js';

const stops = (a: number, b: number, op: 'add' | 'sub', s: CalcLineStrategy) => {
  const path = calcLinePath(a, b, op, s);
  return [path.start, ...path.jumps.map((jump) => jump.to)];
};
const labels = (a: number, b: number, op: 'add' | 'sub', s: CalcLineStrategy) =>
  calcLinePath(a, b, op, s).jumps.map((jump) => jump.label);

describe('Rechenwege am Rechenstrich', () => {
  it('schrittweise', () => {
    expect(stops(47, 38, 'add', 'stepwise')).toEqual([47, 77, 85]);
    expect(labels(47, 38, 'add', 'stepwise')).toEqual(['+30', '+8']);
    expect(stops(83, 47, 'sub', 'stepwise')).toEqual([83, 43, 36]);
    expect(labels(83, 47, 'sub', 'stepwise')).toEqual(['−40', '−7']);
    expect(stops(347, 238, 'add', 'stepwise')).toEqual([347, 547, 577, 585]);
  });

  it('Zehnerstopp, auch am Hunderter', () => {
    expect(stops(47, 38, 'add', 'tensStop')).toEqual([47, 77, 80, 85]);
    expect(stops(83, 47, 'sub', 'tensStop')).toEqual([83, 43, 40, 36]);
    // Zehnersprung nur vom glatten Zehner aus am Hunderter teilen – sonst holprig (−12, −58).
    expect(stops(477, 38, 'add', 'tensStop')).toEqual([477, 507, 510, 515]);
    expect(stops(612, 478, 'sub', 'tensStop')).toEqual([612, 212, 142, 140, 134]);
    expect(labels(612, 478, 'sub', 'tensStop')).toEqual(['−400', '−70', '−2', '−6']);
    expect(stops(480, 54, 'add', 'tensStop')).toEqual([480, 500, 530, 534]);
    expect(stops(8, 7, 'add', 'tensStop')).toEqual([8, 10, 15]);
    expect(stops(15, 8, 'sub', 'tensStop')).toEqual([15, 10, 7]);
  });

  it('Hilfsaufgabe', () => {
    expect(labels(47, 38, 'add', 'compensate')).toEqual(['+40', '−2']);
    expect(stops(47, 38, 'add', 'compensate')).toEqual([47, 87, 85]);
    expect(stops(83, 47, 'sub', 'compensate')).toEqual([83, 33, 36]);
    expect(labels(347, 238, 'add', 'compensate')).toEqual(['+240', '−2']);
    expect(labels(347, 198, 'add', 'compensate')).toEqual(['+200', '−2']);
  });

  it('Ergänzen beginnt beim Subtrahenden; Ergebnis ist die Summe der Sprünge', () => {
    const path = calcLinePath(83, 47, 'sub', 'complement');
    expect([path.start, ...path.jumps.map((jump) => jump.to)]).toEqual([47, 50, 80, 83]);
    expect(path.result).toBe(36);
    expect(stops(612, 478, 'sub', 'complement')).toEqual([478, 480, 500, 600, 610, 612]);
  });

  it('Ergebnis stimmt bei allen Wegen', () => {
    expect(calcLinePath(47, 38, 'add', 'tensStop').result).toBe(85);
    expect(calcLinePath(83, 47, 'sub', 'compensate').result).toBe(36);
  });
});

describe('Erlaubte Formen und Wege', () => {
  it('Zweite Zahl je Zahlenraum', () => {
    expect(allowedSeconds(20)).toEqual(['units']);
    expect(allowedSeconds(100)).toEqual(['tensUnits', 'units']);
    expect(allowedSeconds(1000)).toEqual(['tensUnits', 'hundredsTensUnits']);
  });

  it('Wege je Form und Rechenart', () => {
    expect(allowedStrategies('units', ['add'])).toEqual(['tensStop', 'compensate']);
    expect(allowedStrategies('units', ['sub'])).toEqual(['tensStop', 'compensate', 'complement']);
    expect(allowedStrategies('tensUnits', ['add', 'sub'])).toEqual([
      'stepwise',
      'tensStop',
      'compensate',
      'complement',
    ]);
  });

  it('zieht unpassende Einstellungen auf erlaubte Werte', () => {
    const fixed = normalizeCalcLineConfig({
      range: { min: 0, max: 20 },
      taskType: 'fill',
      operations: ['add'],
      second: 'tensUnits',
      strategy: 'stepwise',
    });
    expect(fixed.second).toBe('units');
    expect(fixed.strategy).toBe('tensStop');
  });

  it('setzt Vorgaben bei sparsamer Konfiguration', () => {
    const fixed = normalizeCalcLineConfig({ range: { min: 0, max: 100 }, taskType: 'fill' });
    expect(fixed).toMatchObject({
      operations: ['add'],
      strategy: 'stepwise',
      arcs: 'given',
      second: 'tensUnits',
    });
  });
});

const capacity = { width: 170, height: 66 };
const generate = (
  config: CalcLineConfig,
  seed = 1,
  cap: typeof capacity & { maxTasks?: number } = capacity,
) =>
  calcLineGenerator.generate(normalizeCalcLineConfig(config), createRng('rechenstrich', seed), cap);
const value = (cells: Cell[], slot: string) => cells.find((cell) => cell.slot === slot);
const rows = (cells: Cell[]) =>
  [...new Set(cells.map((cell) => cell.slot.split('.')[0]!))].map((row) => {
    const of = (name: string) => value(cells, `${row}.${name}`);
    const stations: number[] = [];
    const jumps: string[] = [];
    for (let k = 0; of(`s${k}`); k += 1) stations.push(Number(of(`s${k}`)!.value));
    for (let k = 0; of(`j${k}`); k += 1) jumps.push(String(of(`j${k}`)!.value));
    return {
      a: Number(of('a')!.value),
      b: Number(of('b')!.value),
      op: String(of('op')!.value),
      result: Number(of('result')!.value),
      stations,
      jumps,
      cell: of,
    };
  });
const jumpValue = (label: string) => (label.startsWith('−') ? -1 : 1) * Number(label.slice(1));

describe('Generator Rechenstrich', () => {
  const cases: [number, 'units' | 'tensUnits' | 'hundredsTensUnits'][] = [
    [20, 'units'],
    [100, 'tensUnits'],
    [100, 'units'],
    [1000, 'tensUnits'],
    [1000, 'hundredsTensUnits'],
  ];
  for (const [max, second] of cases)
    for (const strategy of ['stepwise', 'tensStop', 'compensate', 'complement'] as const) {
      if (!allowedStrategies(second, ['add', 'sub']).includes(strategy)) continue;
      it(`bis ${max}, ${second}, ${strategy}: Wege gehen auf`, () => {
        for (let seed = 1; seed <= 40; seed += 1) {
          const cells = generate(
            {
              range: { min: 0, max },
              taskType: 'fill',
              operations: ['add', 'sub'],
              strategy,
              second,
            },
            seed,
          );
          for (const row of rows(cells)) {
            expect(row.jumps.length).toBeGreaterThanOrEqual(2);
            expect(row.stations).toHaveLength(row.jumps.length + 1);
            row.jumps.forEach((label, k) =>
              expect(row.stations[k]! + jumpValue(label)).toBe(row.stations[k + 1]),
            );
            for (const station of row.stations) {
              expect(station).toBeGreaterThanOrEqual(0);
              expect(station).toBeLessThanOrEqual(max);
            }
            expect(row.result).toBe(row.op === '+' ? row.a + row.b : row.a - row.b);
            expect(row.result).toBeGreaterThanOrEqual(0);
            expect(row.result).toBeLessThanOrEqual(max);
            const digits = { units: 1, tensUnits: 2, hundredsTensUnits: 3 }[second];
            expect(String(row.b)).toHaveLength(digits);
            expect(row.b % 10).not.toBe(0);
            if (second === 'units')
              expect(Math.floor(row.a / 10)).not.toBe(Math.floor(row.result / 10));
            if (strategy === 'compensate') expect([7, 8, 9]).toContain(row.b % 10);
            if (strategy === 'complement' && row.op === '−') {
              expect(row.a - row.b).toBeLessThanOrEqual(max / 4);
              expect(row.stations[0]).toBe(row.b);
              expect(row.stations.at(-1)).toBe(row.a);
            }
          }
        }
      });
    }

  it('Rollen je Darstellung', () => {
    const base = { range: { min: 0, max: 100 }, taskType: 'fill', operations: ['add' as const] };
    const [given] = rows(generate({ ...base, arcs: 'given' }));
    expect(given!.cell('a')!.role).toBe('given');
    expect(given!.cell('op')!.role).toBe('given');
    expect(given!.cell('b')!.role).toBe('given');
    expect(given!.cell('result')!.role).toBe('solution');
    expect(given!.cell('s0')!.role).toBe('given');
    expect(given!.cell('s1')!.role).toBe('solution');
    expect(given!.cell('j0')!.role).toBe('given');
    const [empty] = rows(generate({ ...base, arcs: 'empty' }));
    expect(empty!.cell('s0')!.role).toBe('solution');
    expect(empty!.cell('j0')!.role).toBe('solution');
    expect(empty!.cell('result')!.role).toBe('solution');
  });

  it('Anzahl Zeilen aus der Höhe oder der Höchstzahl', () => {
    const config = { range: { min: 0, max: 100 }, taskType: 'fill' };
    expect(rows(generate(config))).toHaveLength(3);
    expect(rows(generate(config, 1, { ...capacity, maxTasks: 5 }))).toHaveLength(5);
  });

  it('unerfüllbare Einstellung wirft ImpossibleConfiguration', () => {
    expect(() =>
      generate({
        // Bis 10 gibt es keinen Zehnerübergang, die Einerform braucht ihn aber.
        range: { min: 0, max: 10 },
        taskType: 'fill',
        operations: ['add'],
        strategy: 'tensStop',
        second: 'units',
      }),
    ).toThrow(ImpossibleConfiguration);
  });

  it('sparsame Konfiguration nutzt die Vorgaben', () => {
    const cells = calcLineGenerator.generate(
      { range: { min: 0, max: 100 }, taskType: 'fill' },
      createRng('rechenstrich', 3),
      capacity,
    );
    const [row] = rows(cells);
    expect(row!.op).toBe('+');
    expect(String(row!.b)).toHaveLength(2);
    expect(row!.cell('j0')!.role).toBe('given');
  });

  it('validate warnt nicht über das, was die Bereinigung ohnehin korrigiert', () => {
    // „bis“ = 20 getippt, gespeichert steht noch ZE und schrittweise.
    const warnings = calcLineGenerator.validate({
      range: { min: 0, max: 20 },
      taskType: 'fill',
      operations: ['add'],
      strategy: 'stepwise',
      second: 'tensUnits',
    });
    expect(warnings).toEqual([]);
    expect(
      calcLineGenerator.validate({
        range: { min: 0, max: 100 },
        taskType: 'fill',
        operations: ['add'],
        strategy: 'complement',
      }),
    ).toEqual([]);
  });

  it('schmales Feld: nur Wege mit so vielen Stationen, wie nebeneinander passen', () => {
    const config = {
      range: { min: 0, max: 1000 },
      taskType: 'fill',
      operations: ['sub' as const],
      strategy: 'complement' as const,
    };
    for (const seed of [1, 2, 3, 4]) {
      // 100 mm: Strich 42 mm → höchstens 5 Stationen zu je 9 mm Abstand.
      for (const row of rows(generate(config, seed, { width: 100, height: 66 }))) {
        expect(row.stations.length).toBeLessThanOrEqual(5);
      }
    }
  });

  it('zu schmales Feld: verständliche Meldung', () => {
    expect(() =>
      generate({ range: { min: 0, max: 100 }, taskType: 'fill' }, 1, { width: 70, height: 66 }),
    ).toThrow(/schmal/u);
  });

  it('„Zahlenraum von“ gilt für erste Zahl und Ergebnis', () => {
    for (const seed of [1, 2, 3]) {
      for (const row of rows(
        generate(
          { range: { min: 40, max: 100 }, taskType: 'fill', operations: ['add', 'sub'] },
          seed,
        ),
      )) {
        expect(row.a).toBeGreaterThanOrEqual(40);
        expect(row.result).toBeGreaterThanOrEqual(40);
      }
    }
  });

  it('zu enger Zahlenraum: Meldung nennt den Zahlenraum', () => {
    expect(() =>
      generate({ range: { min: 21, max: 29 }, taskType: 'fill', second: 'units' }),
    ).toThrow(/Zahlenraum von 21 bis 29/u);
  });

  it('Zehnerstopp: jede Zeile hat wirklich einen Stopp (mehr Sprünge als Stellen)', () => {
    for (const max of [100, 1000]) {
      for (const operation of ['add', 'sub'] as const) {
        for (const seed of [1, 2, 3, 4, 5]) {
          const config = {
            range: { min: 0, max },
            taskType: 'fill',
            operations: [operation],
            strategy: 'tensStop' as const,
            second: max > 100 ? ('hundredsTensUnits' as const) : ('tensUnits' as const),
          };
          for (const row of rows(generate(config, seed))) {
            const places = String(row.b)
              .split('')
              .filter((digit) => digit !== '0').length;
            expect(row.jumps.length).toBeGreaterThan(places);
          }
        }
      }
    }
  });
});
