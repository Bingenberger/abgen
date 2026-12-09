import { useEffect } from 'react';
import type { Editor } from '@tiptap/react';
import { useSpellStore } from '../state/spellStore.js';
import { spellcheckKey } from '../text/spellcheckExtension.js';

/**
 * Markierungen eines Texteditors neu berechnen, sobald das Wörterbuch geladen
 * ist oder Ergebnisse aus dem Hintergrund nachliefert.
 */
export function useSpellcheckRefresh(editor: Editor | null): void {
  useEffect(() => {
    if (!editor) return;
    return useSpellStore.subscribe((state, previous) => {
      if (state.revision === previous.revision && state.checker === previous.checker) return;
      if (editor.isDestroyed) return;
      editor.view.dispatch(editor.state.tr.setMeta(spellcheckKey, true));
    });
  }, [editor]);
}
