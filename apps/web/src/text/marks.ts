import { Mark, mergeAttributes } from '@tiptap/core';
import type { FontId } from '@abgen/model';
import { cssFontFamily } from '@abgen/render';

/**
 * Auszeichnungen aus Anhang A.5 als TipTap-Marken. Die Namen und Attribute
 * stimmen mit dem Dokumentmodell überein, damit `editor.getJSON()` direkt ein
 * gültiges `RichText` liefert.
 */

export interface FontMarkAttributes {
  family: FontId | null;
  weight: 400 | 700 | null;
  italic: boolean | null;
}

export const FontMark = Mark.create({
  name: 'font',

  addAttributes() {
    return {
      family: { default: null },
      weight: { default: null },
      italic: { default: null },
    };
  },

  parseHTML() {
    return [{ tag: 'span[data-font]' }];
  },

  renderHTML({ HTMLAttributes }) {
    const family = HTMLAttributes.family as FontId | null;
    return [
      'span',
      mergeAttributes(
        { 'data-font': family ?? '' },
        family ? { style: `font-family: ${cssFontFamily(family)}` } : {},
      ),
      0,
    ];
  },

  addCommands() {
    return {
      setFont:
        (attributes: Partial<FontMarkAttributes>) =>
        ({ commands }) =>
          commands.setMark(this.name, attributes),
      unsetFont:
        () =>
        ({ commands }) =>
          commands.unsetMark(this.name),
    };
  },
});

export const SizeMark = Mark.create({
  name: 'size',

  addAttributes() {
    return { pt: { default: 16 } };
  },

  parseHTML() {
    return [{ tag: 'span[data-size]' }];
  },

  renderHTML({ HTMLAttributes }) {
    return [
      'span',
      mergeAttributes({
        'data-size': String(HTMLAttributes.pt ?? ''),
        style: `font-size: ${HTMLAttributes.pt as number}pt`,
      }),
      0,
    ];
  },

  addCommands() {
    return {
      setFontSize:
        (pt: number) =>
        ({ commands }) =>
          commands.setMark(this.name, { pt }),
      unsetFontSize:
        () =>
        ({ commands }) =>
          commands.unsetMark(this.name),
    };
  },
});

export const ColorMark = Mark.create({
  name: 'color',

  addAttributes() {
    return { color: { default: '#1a1a1a' } };
  },

  parseHTML() {
    return [{ tag: 'span[data-color]' }];
  },

  renderHTML({ HTMLAttributes }) {
    return [
      'span',
      mergeAttributes({
        'data-color': String(HTMLAttributes.color ?? ''),
        style: `color: ${HTMLAttributes.color as string}`,
      }),
      0,
    ];
  },

  addCommands() {
    return {
      setTextColor:
        (color: string) =>
        ({ commands }) =>
          commands.setMark(this.name, { color }),
      unsetTextColor:
        () =>
        ({ commands }) =>
          commands.unsetMark(this.name),
    };
  },
});

export const SpacingMark = Mark.create({
  name: 'spacing',

  addAttributes() {
    return { letter: { default: 0 } };
  },

  parseHTML() {
    return [{ tag: 'span[data-spacing]' }];
  },

  renderHTML({ HTMLAttributes }) {
    return [
      'span',
      mergeAttributes({
        'data-spacing': String(HTMLAttributes.letter ?? ''),
        style: `letter-spacing: ${HTMLAttributes.letter as number}em`,
      }),
      0,
    ];
  },

  addCommands() {
    return {
      setLetterSpacing:
        (letter: number) =>
        ({ commands }) =>
          commands.setMark(this.name, { letter }),
      unsetLetterSpacing:
        () =>
        ({ commands }) =>
          commands.unsetMark(this.name),
    };
  },
});

/** Manuell gesetzte Lücke zum Schreiben (Anhang A.5). */
export const GapMark = Mark.create({
  name: 'gap',

  addAttributes() {
    return { id: { default: null }, length: { default: null } };
  },

  parseHTML() {
    return [{ tag: 'span[data-gap]' }];
  },

  renderHTML({ HTMLAttributes }) {
    return [
      'span',
      mergeAttributes({
        'data-gap': String(HTMLAttributes.id ?? ''),
        class: 'ab-gap-edit',
      }),
      0,
    ];
  },
});

/** Text, der nur auf dem Lösungsblatt erscheint. */
export const SolutionMark = Mark.create({
  name: 'solution',

  parseHTML() {
    return [{ tag: 'span[data-solution]' }];
  },

  renderHTML() {
    return ['span', { 'data-solution': '', class: 'ab-solution-edit' }, 0];
  },

  addCommands() {
    return {
      toggleSolution:
        () =>
        ({ commands }) =>
          commands.toggleMark(this.name),
    };
  },
});

declare module '@tiptap/core' {
  interface Commands<ReturnType> {
    font: {
      setFont: (attributes: Partial<FontMarkAttributes>) => ReturnType;
      unsetFont: () => ReturnType;
    };
    size: {
      setFontSize: (pt: number) => ReturnType;
      unsetFontSize: () => ReturnType;
    };
    color: {
      setTextColor: (color: string) => ReturnType;
      unsetTextColor: () => ReturnType;
    };
    spacing: {
      setLetterSpacing: (letter: number) => ReturnType;
      unsetLetterSpacing: () => ReturnType;
    };
    solution: {
      toggleSolution: () => ReturnType;
    };
  }
}
