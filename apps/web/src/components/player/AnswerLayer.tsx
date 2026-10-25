import { useCallback, useEffect, useRef, useState } from 'react';
import type { SolutionTargetWithPage, WorksheetDocument } from '@abgen/model';
import { targetKey } from '@abgen/model';
import { attemptsLeft, usePlayerStore } from '../../state/playerStore.js';

/**
 * Eingabefelder über dem Blatt (Phase 7.2). Die Lage misst der Player am
 * gezeichneten Blatt: Aufgabenzellen tragen `data-slot`, Lösungsfelder ihre
 * Feld-ID. So bleibt der Renderer unverändert und ein Blatt aus Phase 6 ist
 * ohne Änderung digital lösbar.
 */

export interface TargetBox {
  key: string;
  target: SolutionTargetWithPage;
  left: number;
  top: number;
  width: number;
  height: number;
}

/** Elemente der Lösungsziele im gezeichneten Blatt suchen und vermessen. */
export function measureTargets(root: HTMLElement, targets: SolutionTargetWithPage[]): TargetBox[] {
  const sheet = root.getBoundingClientRect();
  const boxes: TargetBox[] = [];

  for (const target of targets) {
    const item = root.querySelector(`[data-item-id="${target.itemId}"]`);
    if (!item) continue;
    const element = target.slot
      ? item.querySelector(`[data-slot="${CSS.escape(target.slot)}"]`)
      : item.querySelector('.ab-solution-text, .ab-solution-image');
    if (!element) continue;

    const box = element.getBoundingClientRect();
    boxes.push({
      key: targetKey(target),
      target,
      left: box.left - sheet.left,
      top: box.top - sheet.top,
      width: box.width,
      height: box.height,
    });
  }
  return boxes;
}

export interface AnswerLayerProps {
  document: WorksheetDocument;
  targets: SolutionTargetWithPage[];
  /** Das gezeichnete Blatt, über dem die Felder liegen. */
  sheetRef: React.RefObject<HTMLDivElement | null>;
  /** Neu vermessen, wenn sich etwas ändert (Seite, Zoom, Schriften). */
  deps?: unknown[];
}

export function AnswerLayer({
  document: document_,
  targets,
  sheetRef,
  deps = [],
}: AnswerLayerProps) {
  const [boxes, setBoxes] = useState<TargetBox[]>([]);
  const answers = usePlayerStore((state) => state.answers);
  const checked = usePlayerStore((state) => state.checked);
  const attempts = usePlayerStore((state) => state.attempts);
  const settings = usePlayerStore((state) => state.settings);
  const setAnswer = usePlayerStore((state) => state.setAnswer);
  const frame = useRef<number | null>(null);

  const measure = useCallback(() => {
    const root = sheetRef.current;
    if (!root) return;
    setBoxes(measureTargets(root, targets));
  }, [sheetRef, targets]);

  useEffect(() => {
    measure();
    const onResize = () => {
      if (frame.current !== null) cancelAnimationFrame(frame.current);
      frame.current = requestAnimationFrame(measure);
    };
    window.addEventListener('resize', onResize);
    void document.fonts?.ready.then(measure);
    return () => {
      window.removeEventListener('resize', onResize);
      if (frame.current !== null) cancelAnimationFrame(frame.current);
    };
    // Die Abhängigkeiten kommen bewusst von außen (Seite, Zoom, Assistenz).
  }, [measure, ...deps]);

  return (
    <div className="player-answers">
      {boxes.map((box) => {
        const value = answers[box.key];
        const state = checked[box.key];
        const left = attemptsLeft(box.key, attempts, settings);
        const locked = left === 0 && state !== true;

        return (
          <label
            key={box.key}
            className={`player-answer${state === true ? ' is-right' : ''}${
              state === false ? ' is-wrong' : ''
            }`}
            style={{
              left: `${box.left}px`,
              top: `${box.top}px`,
              width: `${Math.max(box.width, 28)}px`,
              height: `${Math.max(box.height, 24)}px`,
            }}
            onDragOver={(event) => {
              if (box.target.input === 'typed') return;
              event.preventDefault();
            }}
            onDrop={(event) => {
              event.preventDefault();
              if (locked) return;
              const dropped = event.dataTransfer.getData('text/plain');
              if (dropped) setAnswer(box.key, dropped);
            }}
          >
            <span className="visually-hidden">
              Lösung für {box.target.label || box.target.itemId}
            </span>
            <input
              value={value === null || value === undefined ? '' : String(value)}
              readOnly={box.target.input !== 'typed'}
              disabled={locked}
              inputMode={typeof box.target.expected === 'number' ? 'numeric' : 'text'}
              aria-label={`Lösung ${box.target.slot ?? box.target.itemId}`}
              onChange={(event) => setAnswer(box.key, event.target.value)}
            />
            {state === true ? <span className="player-mark">✓</span> : null}
            {state === false ? <span className="player-mark">✗</span> : null}
          </label>
        );
      })}
      {/* Nur zur Kontrolle im Test: Wie viele Felder stehen bereit? */}
      <span hidden data-answer-count={boxes.length} />
      <span hidden data-document={document_.id} />
    </div>
  );
}
