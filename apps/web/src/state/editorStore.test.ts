import { beforeEach, describe, expect, it } from 'vitest';
import { createDocument } from '@abgen/model';
import { useEditorStore, HISTORY_LIMIT } from './editorStore.js';

const reset = () => useEditorStore.getState().load(createDocument({ seed: 1, now: new Date(0) }));

describe('Historie (Phase 1.5)', () => {
  beforeEach(reset);

  it('macht eine Änderung rückgängig und stellt sie wieder her', () => {
    const store = useEditorStore.getState();
    store.apply('Titel ändern', (draft) => {
      draft.meta.title = 'Zahlenmauern';
    });
    expect(useEditorStore.getState().document.meta.title).toBe('Zahlenmauern');

    useEditorStore.getState().undo();
    expect(useEditorStore.getState().document.meta.title).toBe('Neues Arbeitsblatt');

    useEditorStore.getState().redo();
    expect(useEditorStore.getState().document.meta.title).toBe('Zahlenmauern');
  });

  it('fasst Änderungen mit gleichem Schlüssel zu einem Schritt zusammen', () => {
    for (const x of [1, 2, 3, 4, 5]) {
      useEditorStore.getState().apply(
        'Verschieben',
        (draft) => {
          draft.seed = x;
        },
        { coalesceKey: 'drag-1' },
      );
    }
    expect(useEditorStore.getState().document.seed).toBe(5);
    expect(useEditorStore.getState().past).toHaveLength(1);

    useEditorStore.getState().undo();
    expect(useEditorStore.getState().document.seed).toBe(1);
  });

  it('trennt Schritte mit verschiedenen Schlüsseln', () => {
    useEditorStore.getState().apply('A', (draft) => void (draft.seed = 2), { coalesceKey: 'a' });
    useEditorStore.getState().apply('B', (draft) => void (draft.seed = 3), { coalesceKey: 'b' });
    expect(useEditorStore.getState().past).toHaveLength(2);
    useEditorStore.getState().undo();
    expect(useEditorStore.getState().document.seed).toBe(2);
  });

  it('verwirft die Wiederherstellung nach einer neuen Änderung', () => {
    useEditorStore.getState().apply('A', (draft) => void (draft.seed = 2));
    useEditorStore.getState().undo();
    expect(useEditorStore.getState().canRedo()).toBe(true);
    useEditorStore.getState().apply('B', (draft) => void (draft.seed = 3));
    expect(useEditorStore.getState().canRedo()).toBe(false);
  });

  it('merkt sich mindestens 100 Schritte', () => {
    for (let i = 0; i < 150; i += 1) {
      useEditorStore.getState().apply(`Schritt ${i}`, (draft) => void (draft.seed = i + 1));
    }
    expect(useEditorStore.getState().past.length).toBeGreaterThanOrEqual(100);
    expect(useEditorStore.getState().past.length).toBeLessThanOrEqual(HISTORY_LIMIT);
    for (let i = 0; i < 100; i += 1) useEditorStore.getState().undo();
    expect(useEditorStore.getState().document.seed).toBe(50);
  });

  it('benennt den nächsten Schritt', () => {
    useEditorStore.getState().apply('Feld einfügen', (draft) => void (draft.seed = 9));
    expect(useEditorStore.getState().undoLabel()).toBe('Feld einfügen');
    useEditorStore.getState().undo();
    expect(useEditorStore.getState().redoLabel()).toBe('Feld einfügen');
  });

  it('ignoriert Änderungen ohne Wirkung', () => {
    useEditorStore.getState().apply('Nichts', () => {});
    expect(useEditorStore.getState().past).toHaveLength(0);
  });

  it('merkt sich ungespeicherte Änderungen', () => {
    expect(useEditorStore.getState().dirty).toBe(false);
    useEditorStore.getState().apply('A', (draft) => void (draft.seed = 2));
    expect(useEditorStore.getState().dirty).toBe(true);
    useEditorStore.getState().markSaved('doc-1');
    expect(useEditorStore.getState().dirty).toBe(false);
    expect(useEditorStore.getState().remoteId).toBe('doc-1');
  });
});

describe('Abgeleitete Änderungen', () => {
  it('ändern das Dokument ohne Schritt in „Rückgängig“', () => {
    const store = useEditorStore.getState();
    store.load(createDocument({ seed: 1, now: new Date(0) }));
    useEditorStore.getState().applyDerived((draft) => {
      draft.meta.title = 'Neu';
    });
    const state = useEditorStore.getState();
    expect(state.document.meta.title).toBe('Neu');
    expect(state.past).toHaveLength(0);
    expect(state.dirty).toBe(true);
  });
});
