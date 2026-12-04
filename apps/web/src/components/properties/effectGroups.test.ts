import { describe, expect, it } from 'vitest';
import type { TextEffect } from '@abgen/model';
import { EFFECT_LABEL } from './effects.js';
import {
  EFFECT_GROUPS,
  paletteWithCount,
  READING_AIDS,
  SYLLABLE_PALETTE,
  toggleReadingAid,
} from './effectGroups.js';

describe('Lesehilfen und Effekt-Gruppen', () => {
  it('jeder Effekt steht genau einmal als Lesehilfe oder in einer Gruppe', () => {
    const all = [...READING_AIDS, ...EFFECT_GROUPS.flatMap((group) => group.types)];
    expect(new Set(all).size).toBe(all.length);
    expect([...all].sort()).toEqual(Object.keys(EFFECT_LABEL).sort());
  });

  it('Silbenfarben, Silbenbögen und Vokalpunkte sind Lesehilfen', () => {
    expect(READING_AIDS).toEqual(['syllableColors', 'syllableArcs', 'vowelDots']);
  });

  it('schaltet eine Lesehilfe ein und aus, andere Effekte bleiben in Reihenfolge', () => {
    const others: TextEffect[] = [
      { type: 'mirror' } as TextEffect,
      { type: 'reverse', mode: 'letters', writeLine: true } as TextEffect,
    ];
    const on = toggleReadingAid(others, 'syllableColors');
    expect(on.map((effect) => effect.type)).toEqual(['mirror', 'reverse', 'syllableColors']);
    const off = toggleReadingAid(on, 'syllableColors');
    expect(off.map((effect) => effect.type)).toEqual(['mirror', 'reverse']);
  });
});

describe('Anzahl der Silbenfarben', () => {
  it('kürzt auf zwei Farben und behält die gewählten', () => {
    expect(paletteWithCount(['#111111', '#222222', '#333333', '#444444'], 2)).toEqual([
      '#111111',
      '#222222',
    ]);
  });

  it('ergänzt fehlende Farben aus der Grundpalette, ohne Doppelte', () => {
    expect(paletteWithCount(['#c0392b', '#1f5fbf'], 4)).toEqual([...SYLLABLE_PALETTE]);
    expect(paletteWithCount(['#123456'], 3)).toEqual(['#123456', '#c0392b', '#1f5fbf']);
  });

  it('bleibt zwischen zwei und vier Farben', () => {
    expect(paletteWithCount(['#c0392b'], 1)).toHaveLength(2);
    expect(paletteWithCount([...SYLLABLE_PALETTE], 9)).toHaveLength(4);
  });
});
