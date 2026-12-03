import { useEffect, useMemo, useRef, useState } from 'react';
import type { LibraryText, TextFilter } from '@abgen/text';
import { fetchTexts, type TextFacets } from '../../api/texts.js';
import { insertLibraryText, type TextLength } from './insertText.js';

const LENGTHS: { id: TextLength; label: string }[] = [
  { id: 'kurz', label: 'kurz' },
  { id: 'mittel', label: 'mittel' },
  { id: 'lang', label: 'lang' },
];

const words = (text: string) => (text.match(/\p{L}+/gu) ?? []).length;

export interface TextLibraryDialogProps {
  open: boolean;
  onClose(): void;
}

/**
 * Textbibliothek (Dezember 2026): Lese-, Abschreib- und Grammatiktexte nach Thema, Klasse,
 * Länge, Textsorte und Schwerpunkt; Vorschau mit Fassungen, Einfügen als Lese- oder
 * Abschreibtext.
 */
export function TextLibraryDialog({ open, onClose }: TextLibraryDialogProps) {
  const dialog = useRef<HTMLDialogElement | null>(null);
  const [filter, setFilter] = useState<TextFilter>({});
  const [texts, setTexts] = useState<LibraryText[]>([]);
  const [facets, setFacets] = useState<TextFacets | null>(null);
  const [problem, setProblem] = useState('');
  const [chosenId, setChosenId] = useState<string | null>(null);
  const [length, setLength] = useState<TextLength>('mittel');

  useEffect(() => {
    const element = dialog.current;
    if (!element) return;
    if (open && !element.open) element.showModal();
    if (!open && element.open) element.close();
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const timer = window.setTimeout(() => {
      void fetchTexts(filter)
        .then((body) => {
          setTexts(body.texts);
          setFacets(body.facets);
          setProblem('');
        })
        .catch((error: Error) => setProblem(error.message));
    }, 150);
    return () => window.clearTimeout(timer);
  }, [open, filter]);

  const chosen = useMemo(
    () => texts.find((text) => text.id === chosenId) ?? texts[0] ?? null,
    [texts, chosenId],
  );
  const available = chosen ? LENGTHS.filter((entry) => chosen.variants[entry.id]) : [];
  const shownLength: TextLength | null = chosen
    ? available.some((entry) => entry.id === length)
      ? length
      : (available[0]?.id ?? null)
    : null;

  const label = (list: { id: string; label: string }[] | undefined, id: string) =>
    list?.find((entry) => entry.id === id)?.label ?? id;

  const set = (patch: Partial<TextFilter>) => setFilter((current) => ({ ...current, ...patch }));

  const insert = (mode: 'read' | 'copy') => {
    if (!chosen || !shownLength) return;
    void insertLibraryText(chosen, shownLength, mode);
    onClose();
  };

  const select = (
    name: string,
    value: string | undefined,
    options: { id: string; label: string; count?: number }[],
    update: (value: string) => void,
  ) => (
    <label className="field">
      <span>{name}</span>
      <select
        aria-label={name}
        value={value ?? ''}
        onChange={(event) => update(event.target.value)}
      >
        <option value="">alle</option>
        {options.map((option) => (
          <option key={option.id} value={option.id}>
            {option.count !== undefined ? `${option.label} (${option.count})` : option.label}
          </option>
        ))}
      </select>
    </label>
  );

  // Geschlossen nicht im DOM: Filter und Vorschau sollen keine Beschriftungen der Seite doppeln.
  if (!open) return null;

  return (
    <dialog
      className="help-dialog textlib-dialog"
      ref={dialog}
      onClose={onClose}
      aria-label="Texte"
    >
      <header>
        <h2>Texte</h2>
        <button type="button" onClick={onClose} aria-label="Schließen">
          ×
        </button>
      </header>

      <div className="textlib-filters" role="group" aria-label="Filter">
        {select('Thema', filter.topic, facets?.topics ?? [], (topic) =>
          set({ topic: topic || undefined }),
        )}
        {select(
          'Klasse',
          filter.grade !== undefined ? String(filter.grade) : undefined,
          [1, 2, 3, 4].map((grade) => ({ id: String(grade), label: `Klasse ${grade}` })),
          (grade) => set({ grade: grade ? Number(grade) : undefined }),
        )}
        {select('Länge', filter.length, LENGTHS, (value) => {
          const chosenLength = (value || undefined) as TextLength | undefined;
          set({ length: chosenLength });
          // Die Vorschau zeigt die gefilterte Fassung (und fügt sie ein).
          if (chosenLength) setLength(chosenLength);
        })}
        {select('Textsorte', filter.type, facets?.types ?? [], (type) =>
          set({ type: type || undefined }),
        )}
        {select('Schwerpunkt', filter.focus, facets?.foci ?? [], (focus) =>
          set({ focus: focus || undefined }),
        )}
        <label className="field">
          <span>Enthält</span>
          <input
            type="search"
            aria-label="Enthält"
            placeholder="z. B. Hund"
            value={filter.contains ?? ''}
            onChange={(event) => set({ contains: event.target.value || undefined })}
          />
        </label>
      </div>

      {problem ? (
        <p className="error" role="alert">
          {problem}
        </p>
      ) : null}

      <div className="textlib-body">
        <section className="textlib-list" aria-label="Treffer">
          <p className="hint" aria-live="polite">
            {texts.length === 1 ? 'Ein Text' : `${texts.length} Texte`}
          </p>
          <ul>
            {texts.map((text) => (
              <li key={text.id}>
                <button
                  type="button"
                  aria-pressed={chosen?.id === text.id}
                  onClick={() => setChosenId(text.id)}
                >
                  <strong>{text.title}</strong>
                  <span className="textlib-meta">
                    Kl. {text.grade} · {label(facets?.types, text.type)}
                    {text.focus.length
                      ? ` · ${text.focus.map((focus) => label(facets?.foci, focus)).join(', ')}`
                      : ''}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </section>

        <section className="textlib-preview" aria-label="Vorschau">
          {chosen && shownLength ? (
            <>
              <h3>
                {chosen.title} <span className="textlib-meta">Klasse {chosen.grade}</span>
              </h3>
              <div className="textlib-lengths" role="group" aria-label="Fassung">
                {available.map((entry) => (
                  <button
                    key={entry.id}
                    type="button"
                    aria-pressed={entry.id === shownLength}
                    onClick={() => setLength(entry.id)}
                  >
                    {entry.label} ({words(chosen.variants[entry.id]!)} Wörter)
                  </button>
                ))}
              </div>
              <div className={`textlib-text${chosen.type === 'gedicht' ? ' textlib-poem' : ''}`}>
                {chosen.variants[shownLength]!.split(/\n\s*\n/u).map((paragraph, index) => (
                  <p key={index}>{paragraph}</p>
                ))}
              </div>
              {chosen.solution ? (
                <p className="hint">Lösung (kommt nicht aufs Blatt): {chosen.solution}</p>
              ) : null}
              <div className="textlib-actions">
                <button type="button" className="primary" onClick={() => insert('read')}>
                  Als Lesetext
                </button>
                <button type="button" onClick={() => insert('copy')}>
                  Als Abschreibtext
                </button>
              </div>
            </>
          ) : (
            <p className="hint">Kein Text passt zu diesen Filtern.</p>
          )}
        </section>
      </div>
    </dialog>
  );
}
