import { describe, expect, it } from 'vitest';
import { wordProblemTemplateSchema, WORD_PROBLEM_DISPLAY_DEFAULTS } from './wordProblem.js';
import { solutionImageItemSchema } from './items.js';

const template = {
  id: 't',
  theme: 'geld',
  title: 'Buch',
  text: 'Mia hat {a}.',
  question: '?',
  calcs: ['{a} - {b}'],
  answer: 'Mia hat {=}.',
  vars: { a: { format: 'euro' } },
};

describe('Textaufgabe: Vorlagenform', () => {
  it('akzeptiert eine vollständige Vorlage', () => {
    expect(wordProblemTemplateSchema.parse(template).vars.a?.format).toBe('euro');
  });

  it('lehnt unbekannte Platzhalter und fehlende Rechnungen ab', () => {
    expect(wordProblemTemplateSchema.safeParse({ ...template, vars: { g: {} } }).success).toBe(
      false,
    );
    expect(wordProblemTemplateSchema.safeParse({ ...template, calcs: [] }).success).toBe(false);
  });

  it('hat Anzeige-Vorgaben laut Spec', () => {
    expect(WORD_PROBLEM_DISPLAY_DEFAULTS).toEqual({
      question: 'given',
      calc: 'line',
      answer: 'line',
      drawing: false,
      grid: true,
    });
  });
});

describe('Bild als Lösung: Mischung', () => {
  const base = {
    id: 'it-1',
    type: 'solutionImage',
    x: 0,
    y: 0,
    width: 30,
    height: 30,
    rotation: 0,
    locked: false,
    correctAssetId: 'as-1',
  };
  it('parst ohne und mit reseed', () => {
    expect(solutionImageItemSchema.parse(base).reseed).toBeUndefined();
    expect(solutionImageItemSchema.parse({ ...base, reseed: 2 }).reseed).toBe(2);
  });
  it('darf frisch eingefügt noch ohne Bild sein', () => {
    expect(solutionImageItemSchema.safeParse({ ...base, correctAssetId: '' }).success).toBe(true);
  });
});
