import { createDocument } from '@abgen/model';
import { describe, expect, it } from 'vitest';
import { documentFromTemplate } from './templates.js';

describe('Blatt aus einer eigenen Vorlage', () => {
  it('bekommt neue Kennung, neuen Titel und die eigene Autorschaft', () => {
    const template = createDocument({ title: 'Vorlage Herbst' });
    const now = new Date('2026-12-04T10:00:00Z');
    const document = documentFromTemplate(template, {
      title: 'Herbst 3a',
      authorId: 'lokal',
      now,
      seed: 42,
    });
    expect(document.id).not.toBe(template.id);
    expect(document.seed).toBe(42);
    expect(document.meta).toMatchObject({
      title: 'Herbst 3a',
      authorId: 'lokal',
      createdAt: now.toISOString(),
      updatedAt: now.toISOString(),
    });
  });

  it('behält ohne Titel den Titel der Vorlage', () => {
    const template = createDocument({ title: 'Vorlage Herbst' });
    expect(documentFromTemplate(template, { authorId: 'lokal' }).meta.title).toBe('Vorlage Herbst');
  });
});
