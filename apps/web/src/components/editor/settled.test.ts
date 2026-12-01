import { describe, expect, it } from 'vitest';
import { createDocument, type WorksheetDocument } from '@abgen/model';
import { pagesChangedShape } from './settled.js';

const twoPages = (): WorksheetDocument => {
  const base = createDocument({ seed: 1, now: new Date(0) });
  return {
    ...base,
    pages: [
      { ...base.pages[0]!, id: 'a' },
      { ...base.pages[0]!, id: 'b' },
    ],
  };
};

describe('Miniaturen sofort neu, wenn sich die Seiten ändern', () => {
  it('erkennt eine geänderte Reihenfolge bei gleicher Seitenzahl', () => {
    const before = twoPages();
    const after = { ...before, pages: [before.pages[1]!, before.pages[0]!] };
    expect(pagesChangedShape(before, after)).toBe(true);
  });

  it('erkennt Löschen und Hinzufügen', () => {
    const before = twoPages();
    const swapped = { ...before, pages: [before.pages[0]!, { ...before.pages[1]!, id: 'c' }] };
    expect(pagesChangedShape(before, swapped)).toBe(true);
  });

  it('bleibt bei reinen Inhaltsänderungen ruhig', () => {
    const before = twoPages();
    const edited = { ...before, meta: { ...before.meta, title: 'Neu' } };
    expect(pagesChangedShape(before, edited)).toBe(false);
  });
});
