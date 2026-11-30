import { Extension, textInputRule } from '@tiptap/core';
import Bold from '@tiptap/extension-bold';
import Document from '@tiptap/extension-document';
import HardBreak from '@tiptap/extension-hard-break';
import Italic from '@tiptap/extension-italic';
import { BulletList, ListItem, OrderedList } from '@tiptap/extension-list';
import Paragraph from '@tiptap/extension-paragraph';
import Text from '@tiptap/extension-text';
import Underline from '@tiptap/extension-underline';
import { UndoRedo } from '@tiptap/extensions';
import { ColorMark, FontMark, GapMark, SizeMark, SolutionMark, SpacingMark } from './marks.js';
import { Spellcheck, type SpellcheckOptions } from './spellcheckExtension.js';

/** Malpunkt: `*` wird beim Tippen zu `·` (Phase 2.1). */
export const MULTIPLICATION_DOT = '·';

export const MalpunktRule = Extension.create({
  name: 'malpunkt',

  addInputRules() {
    return [textInputRule({ find: /\*$/, replace: MULTIPLICATION_DOT })];
  },
});

/** Absatz mit Ausrichtung und Einzug (Anhang A.5, Phase 2.1). */
export const AbsatzParagraph = Paragraph.extend({
  addAttributes() {
    return {
      align: {
        default: null,
        parseHTML: (element) => element.style.textAlign || null,
        renderHTML: (attributes) =>
          attributes.align ? { style: `text-align: ${attributes.align as string}` } : {},
      },
      indent: {
        default: null,
        parseHTML: (element) => Number(element.dataset.indent ?? 0) || null,
        renderHTML: (attributes) =>
          attributes.indent
            ? {
                'data-indent': String(attributes.indent),
                style: `margin-inline-start: ${(attributes.indent as number) * 5}mm`,
              }
            : {},
      },
    };
  },

  addCommands() {
    return {
      ...this.parent?.(),
    };
  },
});

export const EINZUG_MAX = 8;

/**
 * Erweiterungen des Texteditors. Genau diese Knoten und Marken kennt das
 * Dokumentmodell (Anhang A.5), damit `getJSON()` ein gültiges Dokument ergibt.
 */
export function textExtensions(spellcheck?: SpellcheckOptions) {
  return [
    ...(spellcheck ? [Spellcheck.configure(spellcheck)] : []),
    Document,
    // Dieselben Klassen wie im Druck (`packages/render`): Im Schreibmodus steht der
    // Text damit genau dort, wo er danach steht – ohne Absatzabstände des Browsers.
    AbsatzParagraph.configure({ HTMLAttributes: { class: 'ab-paragraph' } }),
    Text,
    HardBreak,
    BulletList.configure({ HTMLAttributes: { class: 'ab-list' } }),
    OrderedList.configure({ HTMLAttributes: { class: 'ab-list' } }),
    ListItem,
    Bold,
    Italic,
    Underline,
    FontMark,
    SizeMark,
    ColorMark,
    SpacingMark,
    GapMark,
    SolutionMark,
    MalpunktRule,
    UndoRedo,
  ];
}

/** Sonderzeichen für den Mathematik- und Deutschunterricht (Phase 2.1). */
export const SPECIAL_CHARACTERS: { group: string; characters: string[] }[] = [
  {
    group: 'Rechnen',
    characters: ['·', '×', ':', '÷', '−', '+', '=', '≠', '<', '>', '≤', '≥', '≈'],
  },
  { group: 'Brüche', characters: ['½', '⅓', '¼', '¾', '⅔', '⅕', '⅛'] },
  { group: 'Pfeile', characters: ['→', '←', '↔', '↑', '↓', '⇒'] },
  { group: 'Einheiten', characters: ['€', '°', '²', '³', 'ℓ', '…'] },
  { group: 'Deutsch', characters: ['„', '“', '‚', '‘', '–', '·', 'ß', 'Ä', 'Ö', 'Ü'] },
];
