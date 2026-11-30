import { useEffect, useMemo, useState } from 'react';
import { richTextToPlain, type Item } from '@abgen/model';
import { useEditorStore } from '../state/editorStore.js';
import { useSelectionStore } from '../state/selectionStore.js';
import { useSpellStore } from '../state/spellStore.js';
import { replaceWord } from '../state/actions.js';
import { unknownWords } from '../text/spellcheck.js';

/** Text eines Feldes, auch aus Tabellenzellen. */
function itemText(item: Item): string {
  if (item.type === 'text' || item.type === 'bubble' || item.type === 'linedText') {
    return richTextToPlain(item.content);
  }
  if (item.type === 'table') {
    return item.cells
      .flat()
      .map((cell) => richTextToPlain(cell.content))
      .join('\n');
  }
  return '';
}

export function hasText(item: Item): boolean {
  return ['text', 'bubble', 'linedText', 'table'].includes(item.type);
}

/** Tipppause, nach der das Panel den Text prüft. */
const TYPING_PAUSE_MS = 700;

/** Wert, der erst nach `delay` ms ohne Änderung übernommen wird (0: sofort). */
function useSettled<T>(value: T, delay: number): T {
  const [settled, setSettled] = useState(value);
  useEffect(() => {
    if (delay === 0) {
      setSettled(value);
      return;
    }
    const timer = window.setTimeout(() => setSettled(value), delay);
    return () => window.clearTimeout(timer);
  }, [value, delay]);
  return delay === 0 ? value : settled;
}

/**
 * Rechtschreibprüfung für das ausgewählte Feld (Text, Lineatur, Tabelle und
 * Sprechblase – Akzeptanz Phase 2).
 */
export function SpellcheckPanel({ item }: { item: Item }) {
  const locale = useEditorStore((state) => state.document.setup.locale);
  const checker = useSpellStore((state) => state.checker);
  const loading = useSpellStore((state) => state.loading);
  const personal = useSpellStore((state) => state.personal);
  const load = useSpellStore((state) => state.load);
  const addWord = useSpellStore((state) => state.addWord);

  useEffect(() => {
    void load(locale);
  }, [load, locale]);

  // Während im Feld geschrieben wird, erst nach einer Tipppause prüfen:
  // Halbe Wörter sind sonst „unbekannt“ und lösen teure Vorschläge aus.
  const editing = useSelectionStore((state) => state.editingId === item.id);
  const text = useSettled(itemText(item), editing ? TYPING_PAUSE_MS : 0);
  const unknown = useMemo(() => {
    if (!checker) return [];
    const seen = new Set<string>();
    return unknownWords(text, checker, personal).filter((span) => {
      if (seen.has(span.word)) return false;
      seen.add(span.word);
      return true;
    });
  }, [checker, personal, text]);

  if (!hasText(item)) return null;

  return (
    <fieldset>
      <legend>Rechtschreibung</legend>
      {loading ? <p className="hint">Wörterbuch wird geladen …</p> : null}
      {!loading && !checker ? (
        <p className="hint">Für diesen Sprachraum gibt es kein Wörterbuch.</p>
      ) : null}
      {checker && unknown.length === 0 ? <p className="hint">Keine unbekannten Wörter.</p> : null}
      <ul className="spellcheck-list">
        {unknown.map((span) => (
          <li key={span.word}>
            <span className="spellcheck-word">{span.word}</span>
            <span className="spellcheck-suggestions">
              {checker?.suggest(span.word).map((suggestion) => (
                <button
                  key={suggestion}
                  type="button"
                  onClick={() => replaceWord(item.id, span.word, suggestion)}
                >
                  {suggestion}
                </button>
              ))}
              <button type="button" onClick={() => void addWord(span.word)}>
                ins Wörterbuch
              </button>
            </span>
          </li>
        ))}
      </ul>
    </fieldset>
  );
}
