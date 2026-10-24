import { useState } from 'react';
import type { Editor } from '@tiptap/core';
import { availableFonts, type FontId } from '@abgen/model';
import { SPECIAL_CHARACTERS, EINZUG_MAX } from '../text/extensions.js';
import { newId } from '@abgen/model';

export interface TextToolsProps {
  editor: Editor | null;
}

const SIZES = [8, 9, 10, 11, 12, 14, 16, 18, 20, 24, 28, 32, 40, 48];
const COLORS = ['#1a1a1a', '#c0392b', '#1f5fbf', '#2b9e63', '#8e44ad', '#e0a500'];
const SPACINGS = [
  { value: 0, label: 'normal' },
  { value: 0.05, label: 'etwas weit' },
  { value: 0.15, label: 'weit' },
  { value: 0.3, label: 'sehr weit' },
];

/** Formatierung für die Textauswahl (Phase 2.1). */
export function TextTools({ editor }: TextToolsProps) {
  const [showCharacters, setShowCharacters] = useState(false);
  if (!editor) return null;

  const active = (name: string, attributes?: Record<string, unknown>) =>
    editor.isActive(name, attributes);
  const run = () => editor.chain().focus();

  return (
    <div className="text-tools">
      <div className="text-tools-row" role="group" aria-label="Auszeichnung">
        <button
          type="button"
          aria-pressed={active('bold')}
          title="Fett (Strg+B)"
          onClick={() => run().toggleBold().run()}
        >
          <strong>F</strong>
        </button>
        <button
          type="button"
          aria-pressed={active('italic')}
          title="Kursiv (Strg+I)"
          onClick={() => run().toggleItalic().run()}
        >
          <em>K</em>
        </button>
        <button
          type="button"
          aria-pressed={active('underline')}
          title="Unterstrichen (Strg+U)"
          onClick={() => run().toggleUnderline().run()}
        >
          <u>U</u>
        </button>
        <button
          type="button"
          aria-pressed={active('solution')}
          title="Nur auf dem Lösungsblatt sichtbar"
          onClick={() => run().toggleSolution().run()}
        >
          L
        </button>
        <button
          type="button"
          title="Lücke zum Schreiben einfügen"
          onClick={() => run().setMark('gap', { id: newId(), length: null }).run()}
        >
          ___
        </button>
      </div>

      <div className="text-tools-row" role="group" aria-label="Listen und Einzug">
        <button
          type="button"
          aria-pressed={active('bulletList')}
          title="Liste mit Punkten"
          onClick={() => run().toggleBulletList().run()}
        >
          • Liste
        </button>
        <button
          type="button"
          aria-pressed={active('orderedList')}
          title="Nummerierte Liste"
          onClick={() => run().toggleOrderedList().run()}
        >
          1. Liste
        </button>
        <button
          type="button"
          title="Einzug verkleinern"
          onClick={() => {
            const current = Number(editor.getAttributes('paragraph').indent ?? 0);
            run()
              .updateAttributes('paragraph', { indent: Math.max(0, current - 1) || null })
              .run();
          }}
        >
          ⇤
        </button>
        <button
          type="button"
          title="Einzug vergrößern"
          onClick={() => {
            const current = Number(editor.getAttributes('paragraph').indent ?? 0);
            run()
              .updateAttributes('paragraph', { indent: Math.min(EINZUG_MAX, current + 1) })
              .run();
          }}
        >
          ⇥
        </button>
      </div>

      <div className="text-tools-row" role="group" aria-label="Ausrichtung">
        {(
          [
            ['left', 'Links'],
            ['center', 'Mitte'],
            ['right', 'Rechts'],
            ['justify', 'Blocksatz'],
          ] as const
        ).map(([value, label]) => (
          <button
            key={value}
            type="button"
            aria-pressed={editor.getAttributes('paragraph').align === value}
            title={`Absatz: ${label}`}
            onClick={() => run().updateAttributes('paragraph', { align: value }).run()}
          >
            {label}
          </button>
        ))}
      </div>

      <label className="field">
        <span>Schrift der Auswahl</span>
        <select
          value={(editor.getAttributes('font').family as string) ?? ''}
          onChange={(event) =>
            event.target.value
              ? run()
                  .setFont({ family: event.target.value as FontId })
                  .run()
              : run().unsetFont().run()
          }
        >
          <option value="">Feldschrift</option>
          {availableFonts().map(({ id, entry }) => (
            <option key={id} value={id}>
              {entry.name}
            </option>
          ))}
        </select>
      </label>

      <div className="grid-two">
        <label className="field">
          <span>Größe</span>
          <select
            value={String(editor.getAttributes('size').pt ?? '')}
            onChange={(event) =>
              event.target.value
                ? run().setFontSize(Number(event.target.value)).run()
                : run().unsetFontSize().run()
            }
          >
            <option value="">Feldgröße</option>
            {SIZES.map((size) => (
              <option key={size} value={size}>
                {size} pt
              </option>
            ))}
          </select>
        </label>

        <label className="field">
          <span>Zeichenabstand</span>
          <select
            value={String(editor.getAttributes('spacing').letter ?? '')}
            onChange={(event) =>
              event.target.value
                ? run().setLetterSpacing(Number(event.target.value)).run()
                : run().unsetLetterSpacing().run()
            }
          >
            <option value="">normal</option>
            {SPACINGS.filter((entry) => entry.value > 0).map((entry) => (
              <option key={entry.value} value={entry.value}>
                {entry.label}
              </option>
            ))}
          </select>
        </label>
      </div>

      <div className="text-tools-row" role="group" aria-label="Farbe">
        {COLORS.map((color) => (
          <button
            key={color}
            type="button"
            className="color-swatch"
            style={{ background: color }}
            aria-label={`Farbe ${color}`}
            aria-pressed={editor.getAttributes('color').color === color}
            onClick={() => run().setTextColor(color).run()}
          />
        ))}
        <button
          type="button"
          title="Farbe zurücksetzen"
          onClick={() => run().unsetTextColor().run()}
        >
          ✕
        </button>
      </div>

      <button
        type="button"
        className="link"
        onClick={() => setShowCharacters((value) => !value)}
        aria-expanded={showCharacters}
      >
        Sonderzeichen {showCharacters ? 'ausblenden' : 'anzeigen'}
      </button>

      {showCharacters ? (
        <div className="special-characters">
          {SPECIAL_CHARACTERS.map((group) => (
            <div key={group.group}>
              <h4>{group.group}</h4>
              <div className="character-grid">
                {group.characters.map((character) => (
                  <button
                    key={`${group.group}-${character}`}
                    type="button"
                    onClick={() => run().insertContent(character).run()}
                    aria-label={`Zeichen ${character} einfügen`}
                  >
                    {character}
                  </button>
                ))}
              </div>
            </div>
          ))}
        </div>
      ) : null}
    </div>
  );
}
