import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { Item, WorksheetDocument } from '@abgen/model';
import { variantDocument } from '@abgen/generators';
import { FIELD_CSS, FieldContent, PageView, sheetSize } from '@abgen/render';
import { api, ApiError } from '../api/client.js';
import { assetUrl } from '../api/assets.js';
import { settlePendingTexts } from '../state/settle.js';

/**
 * Tafelbild (Phase 7.6): dasselbe Dokument auf dem großen Display. Felder
 * lassen sich schieben, beim Antippen aufdecken, Lösungen einblenden und
 * Varianten neu würfeln – ohne das Dokument zu verändern.
 */

export type BoardAspect = '16:9' | '4:3';

export interface BoardViewProps {
  documentId: string;
  /** Freigabe- oder Render-Token, falls ohne Anmeldung geöffnet. */
  token?: string;
}

interface Placement {
  dx: number;
  dy: number;
}

export function BoardView({ documentId, token }: BoardViewProps) {
  const [document_, setDocument] = useState<WorksheetDocument | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pageIndex, setPageIndex] = useState(0);
  const [aspect, setAspect] = useState<BoardAspect>('16:9');
  const [showSolutions, setShowSolutions] = useState(false);
  const [variantIndex, setVariantIndex] = useState(0);
  const [revealed, setRevealed] = useState<Record<string, boolean>>({});
  const [moved, setMoved] = useState<Record<string, Placement>>({});
  const [scale, setScale] = useState(1);
  const [focusedId, setFocusedId] = useState('');
  const focused = document_?.pages[pageIndex]?.items.find((item) => item.id === focusedId);
  const stage = useRef<HTMLDivElement | null>(null);
  const drag = useRef<{ id: string; x: number; y: number; start: Placement } | null>(null);

  useEffect(() => {
    void api
      .getDocument(documentId, token)
      // Aus Lineaturen umgewandelte Texte genau einmessen (Schemaversion 2).
      .then(async (result) => setDocument(await settlePendingTexts(result.document)))
      .catch((cause: unknown) =>
        setError(cause instanceof ApiError ? cause.message : 'Blatt nicht ladbar.'),
      );
  }, [documentId, token]);

  useEffect(() => {
    const style = window.document.createElement('style');
    style.dataset.abgen = 'board';
    style.textContent = FIELD_CSS;
    window.document.head.append(style);
    return () => style.remove();
  }, []);

  // Das Blatt füllt die Bühne, egal wie groß das Display ist (4K bis iPad).
  const fit = useCallback(() => {
    const element = stage.current;
    if (!element || !document_) return;
    const sheet = focused ?? sheetSize(document_.setup);
    const box = element.getBoundingClientRect();
    const next = Math.min(
      box.width / ((sheet.width / 25.4) * 96),
      box.height / ((sheet.height / 25.4) * 96),
    );
    setScale(Number.isFinite(next) && next > 0 ? next : 1);
  }, [document_, focused]);

  useEffect(() => {
    fit();
    window.addEventListener('resize', fit);
    return () => window.removeEventListener('resize', fit);
  }, [fit, aspect]);

  const shown = useMemo(
    () => (document_ ? variantDocument(document_, { variantIndex }) : null),
    [document_, variantIndex],
  );

  if (error) {
    return (
      <p className="error" role="alert">
        {error}
      </p>
    );
  }
  if (!shown) return <p className="hint">Wird geladen …</p>;

  const pages = shown.pages.length;
  const visible = (item: Item): boolean => {
    if (item.hidden?.board) return false;
    const atStart = item.board?.visibleAtStart ?? true;
    return revealed[item.id] ?? atStart;
  };

  const toggle = (item: Item) => {
    if (!item.board?.toggleOnTap) return;
    setRevealed((current) => ({
      ...current,
      [item.id]: !(current[item.id] ?? item.board?.visibleAtStart ?? true),
    }));
  };

  const startDrag = (event: React.PointerEvent, item: Item) => {
    if (!item.board?.movable) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    drag.current = {
      id: item.id,
      x: event.clientX,
      y: event.clientY,
      start: moved[item.id] ?? { dx: 0, dy: 0 },
    };
  };

  const onDrag = (event: React.PointerEvent) => {
    const current = drag.current;
    if (!current || event.buttons === 0) return;
    const dx = current.start.dx + (event.clientX - current.x) / scale;
    const dy = current.start.dy + (event.clientY - current.y) / scale;
    setMoved((positions) => ({ ...positions, [current.id]: { dx, dy } }));
  };

  const endDrag = () => {
    drag.current = null;
  };

  const resetBoard = () => {
    setRevealed({});
    setMoved({});
    setShowSolutions(false);
    setVariantIndex(0);
    setFocusedId('');
  };

  const fullscreen = () => {
    const element = window.document.documentElement;
    if (window.document.fullscreenElement) void window.document.exitFullscreen();
    else void element.requestFullscreen?.().catch(() => undefined);
  };

  return (
    <div className="board" data-testid="tafelbild" data-aspect={aspect}>
      <header className="board-bar">
        <span className="board-pages">
          <button
            type="button"
            disabled={pageIndex === 0}
            onClick={() => setPageIndex(pageIndex - 1)}
            aria-label="Vorherige Seite"
          >
            ◀
          </button>
          <span>
            {pageIndex + 1} / {pages}
          </span>
          <button
            type="button"
            disabled={pageIndex >= pages - 1}
            onClick={() => setPageIndex(pageIndex + 1)}
            aria-label="Nächste Seite"
          >
            ▶
          </button>
        </span>

        <button
          type="button"
          aria-pressed={showSolutions}
          onClick={() => setShowSolutions((value) => !value)}
        >
          Lösungen {showSolutions ? 'verbergen' : 'aufdecken'}
        </button>
        <button type="button" onClick={() => setVariantIndex((value) => value + 1)}>
          Neue Variante
        </button>
        <label className="field">
          <span className="visually-hidden">Seitenverhältnis</span>
          <select
            aria-label="Seitenverhältnis"
            value={aspect}
            onChange={(event) => setAspect(event.target.value as BoardAspect)}
          >
            <option value="16:9">16 : 9</option>
            <option value="4:3">4 : 3</option>
          </select>
        </label>
        <label className="field">
          <span className="visually-hidden">Aufgabe groß zeigen</span>
          <select
            aria-label="Aufgabe groß zeigen"
            value={focusedId}
            onChange={(event) => setFocusedId(event.target.value)}
          >
            <option value="">Ganzes Blatt</option>
            {shown.pages[pageIndex]?.items
              .filter((item) => !item.hidden?.board)
              .map((item, index) => (
                <option key={item.id} value={item.id}>
                  Feld {index + 1} groß zeigen
                </option>
              ))}
          </select>
        </label>
        <button type="button" onClick={fullscreen}>
          Vollbild
        </button>
        <button type="button" onClick={resetBoard}>
          Zurücksetzen
        </button>
      </header>

      <div className="board-stage" ref={stage}>
        <div
          className="board-sheet"
          style={{ transform: `scale(${scale})` }}
          onPointerMove={onDrag}
          onPointerUp={endDrag}
          onPointerCancel={endDrag}
        >
          {focused ? (
            <div
              style={{
                width: `${focused.width}mm`,
                height: `${focused.height}mm`,
                background: 'white',
                position: 'relative',
              }}
            >
              <FieldContent
                item={
                  shown.pages[pageIndex]?.items.find((item) => item.id === focusedId) ?? focused
                }
                context={{
                  document: shown,
                  pageIndex,
                  mode: showSolutions ? 'solution' : 'board',
                  assetUrl: (id) => assetUrl(shown.assets[id]),
                }}
              />
            </div>
          ) : (
            <PageView
              document={shown}
              pageIndex={pageIndex}
              mode={showSolutions ? 'solution' : 'board'}
              assetUrl={(id) => assetUrl(shown.assets[id])}
              renderItem={(item, context) => {
                if (!visible(item)) return null;
                const placement = moved[item.id];
                return (
                  <div
                    key={item.id}
                    className={item.board?.movable ? 'board-item is-movable' : 'board-item'}
                    data-item-id={item.id}
                    style={{
                      position: 'absolute',
                      left: `${item.x}mm`,
                      top: `${item.y}mm`,
                      width: `${item.width}mm`,
                      height: `${item.height}mm`,
                      transform: [
                        placement ? `translate(${placement.dx}px, ${placement.dy}px)` : '',
                        item.rotation ? `rotate(${item.rotation}deg)` : '',
                      ]
                        .filter(Boolean)
                        .join(' '),
                    }}
                    onPointerDown={(event) => startDrag(event, item)}
                    onClick={() => toggle(item)}
                  >
                    <FieldContent item={item} context={context} />
                  </div>
                );
              }}
            />
          )}
        </div>
      </div>
    </div>
  );
}
