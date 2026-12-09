import { useEffect, useRef } from 'react';
import { EditorContent, useEditor } from '@tiptap/react';
import type { Editor } from '@tiptap/core';
import type { Content } from '@tiptap/core';
import type { BubbleItem, PMDoc, TextItem } from '@abgen/model';
import { borderStyle, textBoxStyle, type RenderContext } from '@abgen/render';
import { textExtensions } from '../text/extensions.js';
import { useSpellStore } from '../state/spellStore.js';
import { useSpellcheckRefresh } from './useSpellcheckRefresh.js';
import { setItemContent } from '../state/actions.js';
import { useAutoHeight } from '../hooks/useAutoHeight.js';
import { canTakeFocus } from './textFocus.js';

export type EditableTextItem = TextItem | BubbleItem;

export interface TextEditorProps {
  item: EditableTextItem;
  context: RenderContext;
  /** Wird mit dem Editor gemeldet, damit die Werkzeuge ihn bedienen können. */
  onReady(editor: Editor | null): void;
  onFinish(): void;
}

/**
 * Texteingabe in einem Feld (Phase 2.1). TipTap schreibt beim Tippen in das
 * Dokument; die Darstellung ist dieselbe wie im Druck, weil dieselben Klassen
 * und Stile gelten.
 */
export function TextEditor({ item, context, onReady, onFinish }: TextEditorProps) {
  const { style } = textBoxStyle(item, context);
  const container = useRef<HTMLDivElement | null>(null);
  useAutoHeight(container, item);

  const editor = useEditor({
    extensions: textExtensions({
      getSpeller: () => useSpellStore.getState().checker,
      getPersonal: () => useSpellStore.getState().personal,
    }),
    // `PMDoc` ist ProseMirror-JSON; TipTap beschreibt denselben Inhalt lockerer.
    content: item.content as unknown as Content,
    // Fokus erst nach dem Aufbau und nur, wenn nicht schon anderswo geschrieben wird.
    autofocus: false,
    editorProps: {
      attributes: {
        class: 'ab-text-edit',
        'aria-label': 'Textinhalt',
      },
      handleKeyDown: (_view, event) => {
        if (event.key === 'Escape') {
          event.preventDefault();
          onFinish();
          return true;
        }
        return false;
      },
    },
    // Wenn der Editor eingehängt ist (dort fokussierte Tiptap sonst selbst).
    onCreate: ({ editor: instance }) => {
      if (canTakeFocus(document.activeElement)) instance.commands.focus('end');
    },
    onUpdate: ({ editor: instance }) => {
      setItemContent(item.id, instance.getJSON() as PMDoc);
    },
  });
  useSpellcheckRefresh(editor);

  useEffect(() => {
    onReady(editor ?? null);
    return () => onReady(null);
  }, [editor, onReady]);

  return (
    <div
      ref={container}
      className="ab-field ab-text ab-text-editing"
      style={{ ...style, ...borderStyle('border' in item ? item.border : undefined, context) }}
    >
      <div className="ab-text-body">
        <EditorContent editor={editor} />
      </div>
    </div>
  );
}
