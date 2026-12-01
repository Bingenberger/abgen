import { describe, expect, it } from 'vitest';
import { TASK_KINDS } from '../../state/factories.js';
import { TASK_CATEGORIES } from './catalog.js';

describe('Aufgaben-Katalog', () => {
  it('ordnet jede Aufgabenart genau einer Gruppe zu', () => {
    for (const { kind } of TASK_KINDS)
      expect(TASK_CATEGORIES.filter((category) => category.kinds.includes(kind)).length, kind).toBe(
        1,
      );
  });
});
