import { describe, expect, it } from 'vitest';
import {
  allowedSeconds,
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
    expect(stops(477, 38, 'add', 'tensStop')).toEqual([477, 500, 507, 510, 515]);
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
