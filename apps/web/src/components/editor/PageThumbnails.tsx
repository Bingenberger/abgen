import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { DotsThreeIcon, PlusIcon } from '@phosphor-icons/react';
import { pagePreviewSvg } from '@abgen/render';
import type { WorksheetDocument } from '@abgen/model';
import { addPage, removePage } from '../../state/actions.js';
import { duplicatePage, movePage } from '../../state/documentActions.js';
import { useEditorStore } from '../../state/editorStore.js';
import { useSelectionStore } from '../../state/selectionStore.js';
import { TeacherNote } from '../PagePanel.js';
import { pagesChangedShape } from './settled.js';

/** Miniaturen werden höchstens alle 500 ms neu gezeichnet: Tippen bleibt flüssig. */
const REDRAW_MS = 500;

function useSettledDocument(): WorksheetDocument {
  const document_ = useEditorStore((state) => state.document);
  const [settled, setSettled] = useState(document_);
  useEffect(() => {
    if (settled === document_) return;
    const timer = window.setTimeout(() => setSettled(document_), REDRAW_MS);
    return () => window.clearTimeout(timer);
  }, [document_, settled]);
  // Seiten hinzufügen, löschen oder verschieben soll sofort sichtbar sein.
  return pagesChangedShape(settled, document_) ? document_ : settled;
}

/** Reiter „Seiten“: Miniaturen aller Seiten mit Aktionen je Seite. */
export function PageThumbnails() {
  const document_ = useSettledDocument();
  const pageCount = useEditorStore((state) => state.document.pages.length);
  const pageIndex = useSelectionStore((state) => state.pageIndex);
  const setPage = useSelectionStore((state) => state.setPage);
  const [menuFor, setMenuFor] = useState<number | null>(null);
  const [noteFor, setNoteFor] = useState<number | null>(null);
  const [dragFrom, setDragFrom] = useState<number | null>(null);
  const moreButtons = useRef(new Map<number, HTMLButtonElement>());

  const previews = useMemo(
    () => document_.pages.map((_, index) => pagePreviewSvg(document_, index, { width: 96 })),
    [document_],
  );

  return (
    <div className="page-thumbs">
      <ol className="page-thumb-list">
        {previews.map((svg, index) => (
          <li
            key={document_.pages[index]?.id ?? index}
            className="page-thumb"
            data-current={index === pageIndex}
            draggable
            onDragStart={() => setDragFrom(index)}
            // Abgebrochenes Ziehen: sonst verschöbe ein späteres Ablegen (z. B. einer Datei) Seiten.
            onDragEnd={() => setDragFrom(null)}
            onDragOver={(event) => event.preventDefault()}
            onDrop={(event) => {
              event.preventDefault();
              if (dragFrom !== null) movePage(dragFrom, index);
              setDragFrom(null);
            }}
          >
            <button
              type="button"
              className="page-thumb-button"
              aria-label={`Seite ${index + 1}`}
              aria-current={index === pageIndex}
              onClick={() => setPage(index)}
            >
              <span
                className="page-thumb-preview"
                aria-hidden="true"
                /* Die Vorschau erzeugt @abgen/render aus dem Dokumentmodell. */
                dangerouslySetInnerHTML={{ __html: svg }}
              />
              <span>Seite {index + 1}</span>
            </button>
            <button
              type="button"
              ref={(element) => {
                if (element) moreButtons.current.set(index, element);
              }}
              className="page-thumb-more"
              aria-label={`Seite ${index + 1}: weitere Aktionen`}
              aria-haspopup="menu"
              aria-expanded={menuFor === index}
              onClick={() => setMenuFor(menuFor === index ? null : index)}
            >
              <DotsThreeIcon size={18} aria-hidden="true" />
            </button>
            {menuFor === index ? (
              <PageMenu
                anchor={moreButtons.current.get(index) ?? null}
                index={index}
                count={pageCount}
                onClose={() => setMenuFor(null)}
                onNote={() => {
                  setMenuFor(null);
                  setPage(index);
                  setNoteFor(index);
                }}
              />
            ) : null}
          </li>
        ))}
        <li className="page-thumb page-thumb-add">
          <button type="button" className="page-thumb-button" onClick={() => addPage()}>
            <span className="page-thumb-preview" aria-hidden="true">
              <PlusIcon size={22} />
            </span>
            <span>Neue Seite</span>
          </button>
        </li>
      </ol>
      {noteFor !== null ? (
        <div className="page-note" role="group" aria-label={`Hinweis zu Seite ${noteFor + 1}`}>
          <TeacherNote />
          <button type="button" onClick={() => setNoteFor(null)}>
            Fertig
          </button>
        </div>
      ) : null}
    </div>
  );
}

function PageMenu({
  anchor,
  index,
  count,
  onClose,
  onNote,
}: {
  anchor: HTMLElement | null;
  index: number;
  count: number;
  onClose(): void;
  onNote(): void;
}) {
  const root = useRef<HTMLDivElement | null>(null);
  const [position, setPosition] = useState<{ left: number; top: number } | null>(null);

  // Frei über allem, damit die Seiten-Auswahl das Menü nicht abschneidet: unter
  // dem ⋯-Knopf, bei Platzmangel darüber, nie über den Fensterrand hinaus.
  useLayoutEffect(() => {
    const menu = root.current;
    if (!menu || !anchor) return;
    const button = anchor.getBoundingClientRect();
    const { offsetWidth: width, offsetHeight: height } = menu;
    const below = button.bottom + 4;
    const top =
      below + height <= window.innerHeight - 8 ? below : Math.max(8, button.top - 4 - height);
    const left = Math.min(Math.max(8, button.right - width), window.innerWidth - width - 8);
    setPosition({ left, top });
  }, [anchor]);
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      event.preventDefault();
      event.stopImmediatePropagation();
      onClose();
    };
    const onPointer = (event: PointerEvent) => {
      const target = event.target as Node;
      if (root.current?.contains(target) || anchor?.contains(target)) return;
      onClose();
    };
    window.addEventListener('keydown', onKey, true);
    window.addEventListener('pointerdown', onPointer);
    return () => {
      window.removeEventListener('keydown', onKey, true);
      window.removeEventListener('pointerdown', onPointer);
    };
  }, [onClose, anchor]);

  const item = (label: string, action: () => void, disabled = false) => (
    <button
      type="button"
      role="menuitem"
      disabled={disabled}
      onClick={() => {
        onClose();
        action();
      }}
    >
      {label}
    </button>
  );

  // An <body> hängen: Die Seiten-Auswahl ist verschoben und hat Bildlauf.
  return createPortal(
    <div
      className="page-menu"
      role="menu"
      aria-label={`Seite ${index + 1}`}
      ref={root}
      style={position ? position : { left: 0, top: 0, visibility: 'hidden' }}
    >
      {item('Duplizieren', () => duplicatePage(index))}
      {item('Nach vorne', () => movePage(index, index - 1), index === 0)}
      {item('Nach hinten', () => movePage(index, index + 1), index >= count - 1)}
      <button type="button" role="menuitem" onClick={onNote}>
        Hinweis zur Seite …
      </button>
      {item('Löschen', () => removePage(index), count < 2)}
    </div>,
    document.body,
  );
}
