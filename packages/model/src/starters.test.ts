import { describe, expect, it } from 'vitest';
import { documentFromStarter, STARTER_TEMPLATES } from './starters.js';
import { parseDocument } from './validate.js';

describe('Startvorlagen', () => {
  it('liefert sechs Vorlagen mit eindeutigen Kennungen', () => {
    expect(STARTER_TEMPLATES).toHaveLength(6);
    const ids = STARTER_TEMPLATES.map((template) => template.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it.each(STARTER_TEMPLATES.map((template) => template.id))(
    'baut eine Seite mit Feldern: %s',
    (id) => {
      const document = documentFromStarter(id, { authorId: 'u-1', seed: 7 });
      expect(document).not.toBeNull();
      expect(document!.pages).toHaveLength(1);
      expect(document!.seed).toBe(7);
      expect(document!.meta.authorId).toBe('u-1');
    },
  );

  it.each(['leeres-a4', 'lineaturblatt', 'wochenplan', 'memory-karten', 'bingo'])(
    'ist ohne Aufgabenfelder sofort gültig: %s',
    (id) => {
      // Vorlagen mit Aufgabenfeldern brauchen erst die Generatoren (fillTasks).
      expect(() => parseDocument(documentFromStarter(id, { seed: 3 }))).not.toThrow();
    },
  );

  it('gibt für unbekannte Vorlagen null zurück', () => {
    expect(documentFromStarter('gibt-es-nicht')).toBeNull();
  });
});
