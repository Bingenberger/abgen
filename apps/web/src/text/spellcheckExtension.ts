import { Extension } from '@tiptap/core';
import { Plugin, PluginKey } from '@tiptap/pm/state';
import { Decoration, DecorationSet } from '@tiptap/pm/view';
import type { EditorState } from '@tiptap/pm/state';
import { unknownWords, type Speller } from './spellcheck.js';

export const spellcheckKey = new PluginKey('abgen-spellcheck');

export interface SpellcheckOptions {
  /** Liefert das geladene Wörterbuch; `null`, solange es fehlt. */
  getSpeller(): Speller | null;
  /** Persönliches Wörterbuch der Lehrkraft. */
  getPersonal(): ReadonlySet<string>;
}

function decorate(state: EditorState, options: SpellcheckOptions): DecorationSet {
  const checker = options.getSpeller();
  if (!checker) return DecorationSet.empty;
  const personal = options.getPersonal();
  const decorations: Decoration[] = [];

  state.doc.descendants((node, position) => {
    if (!node.isText || !node.text) return;
    for (const span of unknownWords(node.text, checker, personal)) {
      decorations.push(
        Decoration.inline(position + span.from, position + span.to, {
          class: 'ab-spell-error',
        }),
      );
    }
  });

  return DecorationSet.create(state.doc, decorations);
}

/** Markiert unbekannte Wörter mit einer welligen Linie (Phase 2). */
export const Spellcheck = Extension.create<SpellcheckOptions>({
  name: 'spellcheck',

  addOptions() {
    return {
      getSpeller: () => null,
      getPersonal: () => new Set<string>(),
    };
  },

  addProseMirrorPlugins() {
    const options = this.options;
    return [
      new Plugin({
        key: spellcheckKey,
        state: {
          init: (_config, state) => decorate(state, options),
          apply: (transaction, value, _old, state) =>
            transaction.docChanged || transaction.getMeta(spellcheckKey)
              ? decorate(state, options)
              : value,
        },
        props: {
          decorations(state) {
            return spellcheckKey.getState(state) as DecorationSet;
          },
        },
      }),
    ];
  },
});
