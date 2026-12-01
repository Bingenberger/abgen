import { describe, expect, it } from 'vitest';
import { createDocument } from './factory.js';
import { STARTER_TEMPLATES } from './starters.js';
import { taskStyleOf, TASK_STYLES } from './document.js';
import { parseDocument } from './validate.js';

describe('Stil der Übungen', () => {
  it('kennt Klassisch, Freundlich und Bunt', () => {
    expect(TASK_STYLES).toEqual(['classic', 'friendly', 'colorful']);
  });

  it('neue Blätter und Startvorlagen sind freundlich', () => {
    expect(createDocument({ seed: 1, now: new Date(0) }).setup.taskStyle).toBe('friendly');
    for (const template of STARTER_TEMPLATES)
      expect(template.build({ seed: 1 }).setup.taskStyle, template.id).toBe('friendly');
  });

  it('ohne Angabe gilt Klassisch – alte Blätter drucken wie bisher', () => {
    const document = createDocument({ seed: 1, now: new Date(0) });
    const setup = { ...document.setup };
    delete setup.taskStyle;
    expect(taskStyleOf(setup)).toBe('classic');
    expect(() => parseDocument({ ...document, setup })).not.toThrow();
  });
});
