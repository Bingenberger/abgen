import { describe, expect, it } from 'vitest';
import type { TextEffect } from '@abgen/model';
import { EFFECT_LABEL } from './effects.js';
import { EFFECT_GROUPS, READING_AIDS, toggleReadingAid } from './effectGroups.js';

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
