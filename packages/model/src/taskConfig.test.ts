import { describe, expect, it } from 'vitest';
import { taskConfigSchema } from './task.js';

describe('Konfiguration einer Aufgabe beim Laden', () => {
  it('generische Konfiguration behält ihre Zusatzschlüssel (Zahlenstrahl)', () => {
    const config = {
      range: { min: 0, max: 20 },
      taskType: 'labels',
      step: 1,
      labelEvery: 5,
      jumps: 0,
    };
    expect(taskConfigSchema.parse(config)).toEqual(config);
  });

  it('Rechenstrich behält Bögen und zweite Zahl', () => {
    const config = {
      range: { min: 0, max: 100 },
      taskType: 'fill',
      operations: ['add'],
      strategy: 'stepwise',
      arcs: 'empty',
      second: 'tensUnits',
      crossing: { tens: 'with' },
    };
    expect(taskConfigSchema.parse(config)).toEqual(config);
  });

  it('Rechenrahmen behält Größe', () => {
    const config = { range: { min: 0, max: 100 }, taskType: 'draw', size: 100 };
    expect(taskConfigSchema.parse(config)).toEqual(config);
  });

  it('Entdeckerpäckchen behält Rechenart, Musterbruch und Schreiblinien', () => {
    const config = {
      range: { min: 0, max: 20 },
      taskType: 'fill',
      operation: 'sub',
      breakPattern: true,
      writingLines: 3,
    };
    expect(taskConfigSchema.parse(config)).toEqual(config);
  });

  it('Kästchenmuster behält Achse und Schwierigkeit', () => {
    const config = {
      range: { min: 0, max: 0 },
      taskType: 'mirror',
      axis: 'horizontal',
      difficulty: 'hard',
    };
    expect(taskConfigSchema.parse(config)).toEqual(config);
  });

  it('Lesemalblatt behält Satz- und Bilderzahl', () => {
    const config = { range: { min: 0, max: 0 }, taskType: 'color', sentences: 6, distractors: 1 };
    expect(taskConfigSchema.parse(config)).toEqual(config);
  });

  it('Silbenteppich und Satzpuzzle behalten ihre Eingaben', () => {
    const carpet = {
      range: { min: 0, max: 0 },
      taskType: 'read',
      consonants: 'M L Sch',
      vowels: 'extended',
      layout: 'mixed',
      capital: false,
    };
    expect(taskConfigSchema.parse(carpet)).toEqual(carpet);
    const puzzle = { range: { min: 0, max: 0 }, taskType: 'order', texts: ['Tim liest.'] };
    expect(taskConfigSchema.parse(puzzle)).toEqual(puzzle);
  });

  it('Wortübungen behalten Wörter, Lückenart und Bilder', () => {
    const gaps = {
      range: { min: 0, max: 0 },
      taskType: 'fill',
      words: ['Biene', 'Brief'],
      gaps: 'letters',
      letters: 'ie',
    };
    expect(taskConfigSchema.parse(gaps)).toEqual(gaps);
    const pictures = {
      range: { min: 0, max: 0 },
      taskType: 'write',
      words: ['Hund'],
      pictures: { Hund: 'asset-1' },
      lines: true,
    };
    expect(taskConfigSchema.parse(pictures)).toEqual(pictures);
  });
});
