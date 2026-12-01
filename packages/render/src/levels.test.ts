import { describe, expect, it } from 'vitest';
import { createDocument, type Item, type WorksheetDocument } from '@abgen/model';
import { levelMarks, levelsUsed, matchesLevel } from './context.js';

const item = (levels?: Item['levels']) =>
  ({ id: 'x', type: 'shape', ...(levels ? { levels } : {}) }) as unknown as Item;

describe('Lerngruppen im Render', () => {
  it('ein Feld ohne Lerngruppen erscheint überall', () => {
    expect(matchesLevel(item(), 'advanced')).toBe(true);
    expect(matchesLevel(item([]), 'basic')).toBe(true);
  });

  it('ein Feld mit Lerngruppen erscheint nur auf deren Blättern', () => {
    const both = item(['basic', 'standard']);
    expect(matchesLevel(both, 'standard')).toBe(true);
    expect(matchesLevel(both, 'advanced')).toBe(false);
    expect(matchesLevel(both, undefined)).toBe(true);
  });

  it('nennt die benutzten Lerngruppen in fester Reihenfolge', () => {
    const base = createDocument({ seed: 1, now: new Date(0) });
    const doc = {
      ...base,
      pages: [{ ...base.pages[0]!, items: [item(['advanced']), item(['basic']), item()] }],
    } as WorksheetDocument;
    expect(levelsUsed(doc)).toEqual(['basic', 'advanced']);
    expect(levelsUsed(base)).toEqual([]);
  });

  it('Kennzeichen am Feld: alle Sterne der Liste', () => {
    expect(levelMarks(['basic', 'advanced'])).toBe('★ ★★★');
    expect(levelMarks(undefined)).toBe('');
  });
});
