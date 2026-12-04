import type { TextEffect } from '@abgen/model';
import { defaultEffect, type EffectType } from './effects.js';

/** Lesehilfen: Schalter im Reiter „Text“, nicht unter „Effekte“. */
export const READING_AIDS: readonly EffectType[] = ['syllableColors', 'syllableArcs', 'vowelDots'];

/** Effekte als Kacheln im Reiter „Effekte“. */
export const EFFECT_GROUPS: readonly {
  title: 'Übung daraus machen' | 'Verfremden';
  types: EffectType[];
}[] = [
  {
    title: 'Übung daraus machen',
    types: ['cloze', 'reverse', 'shuffle', 'wordSnake', 'case', 'shuffleSentences'],
  },
  { title: 'Verfremden', types: ['mirror', 'eraser', 'strokesOnly', 'highlightChars'] },
];

/** Kleine Vorschau auf der Kachel. */
export const EFFECT_PREVIEW: Readonly<Partial<Record<EffectType, string>>> = {
  cloze: 'H_us',
  reverse: 'suaH',
  shuffle: 'uHsa',
  wordSnake: 'dasHaus',
  case: 'HAUS',
  shuffleSentences: '2 · 1 · 3',
  mirror: 'Haus',
  eraser: 'Haus',
  strokesOnly: '┃╲┃',
  highlightChars: 'Haus',
};

/** Lesehilfe ein (mit Grundeinstellung anhängen) oder aus (alle dieses Typs entfernen). */
export function toggleReadingAid(effects: readonly TextEffect[], type: EffectType): TextEffect[] {
  return effects.some((effect) => effect.type === type)
    ? effects.filter((effect) => effect.type !== type)
    : [...effects, defaultEffect(type)];
}

/** Grundfarben der Silbenfarben: Rot und Blau zuerst (zweifarbige Silbenmethode). */
export const SYLLABLE_PALETTE: readonly string[] = ['#c0392b', '#1f5fbf', '#2b9e63', '#8e44ad'];

/** Wählbare Anzahl der Silbenfarben. */
export const SYLLABLE_COLOR_COUNTS = [2, 3, 4] as const;

/**
 * Palette mit `count` Farben (2–4): kürzt hinten oder ergänzt aus der Grundpalette,
 * die schon gewählten Farben bleiben.
 */
export function paletteWithCount(palette: readonly string[], count: number): string[] {
  const wanted = Math.min(4, Math.max(2, Math.round(count)));
  const next = palette.slice(0, wanted);
  for (const color of SYLLABLE_PALETTE) {
    if (next.length >= wanted) break;
    if (!next.some((entry) => entry.toLowerCase() === color)) next.push(color);
  }
  return next;
}
