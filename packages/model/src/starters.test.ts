import { describe, expect, it } from 'vitest';
import { documentFromStarter, STARTER_TEMPLATES } from './starters.js';
import { parseDocument } from './validate.js';
import { LINEATURE_STYLE } from './lineature.js';

describe('Startvorlagen', () => {
  it('liefert neun Vorlagen mit eindeutigen Kennungen', () => {
    expect(STARTER_TEMPLATES).toHaveLength(9);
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

  it('Lineaturen der Vorlagen haben den Zeilenabstand ihrer Stufe', () => {
    for (const template of STARTER_TEMPLATES) {
      const document = documentFromStarter(template.id, { seed: 1 })!;
      for (const item of document.pages.flatMap((page) => page.items)) {
        if (item.type !== 'linedText') continue;
        expect(item.rowGap, template.id).toBe(LINEATURE_STYLE[item.grade].gap);
      }
    }
  });
});
