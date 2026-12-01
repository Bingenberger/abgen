import { lazy, Suspense, useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { Editor } from '@tiptap/core';
import {
  AlignBottomIcon,
  AlignCenterHorizontalIcon,
  AlignCenterVerticalIcon,
  AlignLeftIcon,
  AlignRightIcon,
  AlignTopIcon,
  ArrowsInLineHorizontalIcon,
  ArrowsInLineVerticalIcon,
  ArrowsOutIcon,
  BoundingBoxIcon,
  CopyIcon,
  LockIcon,
  LockOpenIcon,
  SelectionSlashIcon,
  SlidersHorizontalIcon,
  StackMinusIcon,
  StackPlusIcon,
  TrashIcon,
} from '@phosphor-icons/react';
import { ITEM_TYPE_LABEL } from '@abgen/render';
import { commandById, readCommandContext } from '../../commands/commands.js';
import { themeOf } from '../../palette/palette.js';
import { itemsOnPage, useEditorStore } from '../../state/editorStore.js';
import { useOverlayStore } from '../../state/overlayStore.js';
import { useSelectionStore } from '../../state/selectionStore.js';
import { useUiStore } from '../../state/uiStore.js';
import { useViewStore } from '../../state/viewStore.js';
import { placeCard, type Box } from '../card/placeCard.js';
import { CardQuick } from './cardQuick.js';

const TextTools = lazy(() =>
  import('../TextTools.js').then((module) => ({ default: module.TextTools })),
);

/** Abstand zum Federmäppchen am unteren Rand. */
const BOTTOM_RESERVE = 96;

const toBox = (rect: DOMRect): Box => ({
  left: rect.left,
  top: rect.top,
  width: rect.width,
  height: rect.height,
});

/** Umriss aller gewählten Felder in Bildschirmkoordinaten. */
function selectionBox(): Box | null {
  const outlines = [...document.querySelectorAll('.selection-outline')].map((node) =>
    node.getBoundingClientRect(),
  );
  if (outlines.length === 0) return null;
  const left = Math.min(...outlines.map((rect) => rect.left));
  const top = Math.min(...outlines.map((rect) => rect.top));
  const right = Math.max(...outlines.map((rect) => rect.right));
  const bottom = Math.max(...outlines.map((rect) => rect.bottom));
  return { left, top, width: right - left, height: bottom - top };
}

/** Andere Felder der aktuellen Seite: Die Karte soll sie nicht verdecken. */
function otherFields(): Box[] {
  return [...document.querySelectorAll('.sheet.is-active .item')]
    .filter(
      (node) => !useSelectionStore.getState().ids.includes(node.getAttribute('data-item-id') ?? ''),
    )
    .map((node) => toBox(node.getBoundingClientRect()));
}

/** Sichtbarer Teil der Zeichenfläche ohne Seitenleiste und Federmäppchen. */
function freeArea(): Box | null {
  const canvas = document.querySelector('.canvas')?.getBoundingClientRect();
  if (!canvas) return null;
  const area = toBox(canvas);
  const drawer = document.querySelector('.settings-drawer')?.getBoundingClientRect();
  if (drawer) area.width = Math.max(0, drawer.left - 8 - area.left);
  // Angeheftetes Seiten-Panel links: die Karte darf nicht darunter landen.
  const pinned = document.querySelector('.pinned-pages')?.getBoundingClientRect();
  if (pinned) {
    const shift = Math.max(0, pinned.right + 8 - area.left);
    area.left += shift;
    area.width = Math.max(0, area.width - shift);
  }
  area.height = Math.max(0, area.height - BOTTOM_RESERVE);
  return area;
}

function run(id: string) {
  commandById(id)?.run(readCommandContext());
}

interface Action {
  id: string;
  label: string;
  icon: React.ReactElement;
}

const SINGLE: Action[] = [
  { id: 'edit.duplicate', label: 'Duplizieren', icon: <CopyIcon size={18} /> },
  { id: 'arrange.forward', label: 'Nach vorne', icon: <StackPlusIcon size={18} /> },
  { id: 'arrange.backward', label: 'Nach hinten', icon: <StackMinusIcon size={18} /> },
  { id: 'edit.lock', label: 'Sperren', icon: <LockIcon size={18} /> },
  { id: 'edit.delete', label: 'Löschen', icon: <TrashIcon size={18} /> },
];

const MULTIPLE: Action[] = [
  { id: 'align.left', label: 'Links ausrichten', icon: <AlignLeftIcon size={18} /> },
  {
    id: 'align.hcenter',
    label: 'Waagerecht zentrieren',
    icon: <AlignCenterHorizontalIcon size={18} />,
  },
  { id: 'align.right', label: 'Rechts ausrichten', icon: <AlignRightIcon size={18} /> },
  { id: 'align.top', label: 'Oben ausrichten', icon: <AlignTopIcon size={18} /> },
  {
    id: 'align.vcenter',
    label: 'Senkrecht zentrieren',
    icon: <AlignCenterVerticalIcon size={18} />,
  },
  { id: 'align.bottom', label: 'Unten ausrichten', icon: <AlignBottomIcon size={18} /> },
  {
    id: 'align.distributeX',
    label: 'Waagerecht verteilen',
    icon: <ArrowsInLineHorizontalIcon size={18} />,
  },
  {
    id: 'align.distributeY',
    label: 'Senkrecht verteilen',
    icon: <ArrowsInLineVerticalIcon size={18} />,
  },
  { id: 'align.matchBoth', label: 'Größe angleichen', icon: <ArrowsOutIcon size={18} /> },
];

/**
 * Karte am Feld: erscheint neben der Auswahl und bietet das Wichtigste an. Beim
 * Schreiben steht dort die Textleiste.
 */
export function FieldCard({ textEditor }: { textEditor: unknown }) {
  const document_ = useEditorStore((state) => state.document);
  const pageIndex = useSelectionStore((state) => state.pageIndex);
  const ids = useSelectionStore((state) => state.ids);
  const editingId = useSelectionStore((state) => state.editingId);
  const interaction = useOverlayStore((state) => state.interaction);
  const zoom = useViewStore((state) => state.zoom);
  const settingsOpen = useUiStore((state) => state.settingsOpen);
  const openSettings = useUiStore((state) => state.setSettingsOpen);
  const card = useRef<HTMLElement | null>(null);
  const [position, setPosition] = useState<{ left: number; top: number } | null>(null);

  const items = itemsOnPage(document_, pageIndex).filter((item) => ids.includes(item.id));
  const writing = !!editingId && !!textEditor && items.length === 1;
  const visible = items.length > 0 && interaction === 'idle';

  const place = useCallback(() => {
    const element = card.current;
    const target = selectionBox();
    const area = freeArea();
    if (!element || !target || !area) return;
    const next = placeCard(
      target,
      area,
      { width: element.offsetWidth, height: element.offsetHeight },
      12,
      otherFields(),
    );
    setPosition((current) =>
      current && current.left === next.left && current.top === next.top
        ? current
        : { left: next.left, top: next.top },
    );
  }, []);

  // Nach jeder Änderung an Auswahl, Feldern, Zoom oder Leisten neu ausrichten.
  useLayoutEffect(() => {
    if (!visible) {
      setPosition(null);
      return;
    }
    place();
  }, [visible, place, document_, ids, zoom, writing, settingsOpen, pageIndex]);

  // Scrollen der Zeichenfläche und Fenstergröße.
  useEffect(() => {
    if (!visible) return;
    const canvas = document.querySelector('.canvas');
    let frame = 0;
    const later = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(place);
    };
    canvas?.addEventListener('scroll', later, { passive: true });
    window.addEventListener('resize', later);
    // Die Karte selbst wächst (z. B. Sonderzeichen in der Textleiste).
    const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(later);
    if (card.current) observer?.observe(card.current);
    return () => {
      observer?.disconnect();
      cancelAnimationFrame(frame);
      canvas?.removeEventListener('scroll', later);
      window.removeEventListener('resize', later);
    };
  }, [visible, place, writing]);

  if (!visible) return null;

  const single = items.length === 1 ? items[0]! : null;
  const locked = items.every((item) => item.locked);
  const context = readCommandContext();
  const style = position
    ? { left: position.left, top: position.top }
    : { left: 0, top: 0, visibility: 'hidden' as const };

  // Esc in der Karte: Auswahl aufheben, Fokus zurück auf die Zeichenfläche.
  const onKeyDown = (event: React.KeyboardEvent) => {
    if (event.key !== 'Escape' || writing) return;
    event.preventDefault();
    event.stopPropagation();
    useSelectionStore.getState().clear();
    (document.querySelector('.canvas') as HTMLElement | null)?.focus();
  };

  if (writing) {
    return (
      <section ref={card} className="field-card text-card" aria-label="Textleiste" style={style}>
        <Suspense fallback={<p className="hint">Textwerkzeuge werden geladen …</p>}>
          <TextTools editor={textEditor as Editor} />
        </Suspense>
      </section>
    );
  }

  const theme = single ? themeOf(single.type) : null;
  const settingsButton = (
    <button type="button" className="card-settings" onClick={() => openSettings(true)}>
      <SlidersHorizontalIcon size={17} aria-hidden="true" /> Alle Einstellungen …
    </button>
  );

  return (
    <section
      ref={card}
      className="field-card"
      aria-label="Feld-Karte"
      style={style}
      onKeyDown={onKeyDown}
    >
      <header className="card-head">
        {theme ? <span className="card-dot" data-theme={theme} aria-hidden="true" /> : null}
        {single ? ITEM_TYPE_LABEL[single.type] : `${items.length} Felder`}
        {locked ? <span className="card-locked">gesperrt</span> : null}
      </header>

      {locked ? (
        <div className="card-actions">
          <button type="button" onClick={() => run('edit.lock')}>
            <LockOpenIcon size={18} aria-hidden="true" /> Entsperren
          </button>
          {settingsButton}
        </div>
      ) : (
        <>
          {single ? (
            <div className="card-quick">
              <CardQuick item={single} />
            </div>
          ) : (
            <div className="card-tools" role="group" aria-label="Ausrichten und verteilen">
              {MULTIPLE.map((action) => (
                <button
                  key={action.id}
                  type="button"
                  className="icon-button"
                  aria-label={action.label}
                  title={action.label}
                  disabled={!commandById(action.id)?.enabled(context)}
                  onClick={() => run(action.id)}
                >
                  <span aria-hidden="true">{action.icon}</span>
                </button>
              ))}
              {items.some((item) => item.groupId) ? (
                <button
                  type="button"
                  className="icon-button"
                  aria-label="Gruppierung aufheben"
                  title="Gruppierung aufheben"
                  onClick={() => run('arrange.ungroup')}
                >
                  <SelectionSlashIcon size={18} aria-hidden="true" />
                </button>
              ) : (
                <button
                  type="button"
                  className="icon-button"
                  aria-label="Gruppieren"
                  title="Gruppieren"
                  onClick={() => run('arrange.group')}
                >
                  <BoundingBoxIcon size={18} aria-hidden="true" />
                </button>
              )}
            </div>
          )}
          <div className="card-tools" role="group" aria-label="Feld">
            {(single
              ? SINGLE
              : SINGLE.filter(
                  (action) => action.id !== 'arrange.forward' && action.id !== 'arrange.backward',
                )
            ).map((action) => (
              <button
                key={action.id}
                type="button"
                className="icon-button"
                aria-label={action.label}
                title={action.label}
                onClick={() => run(action.id)}
              >
                <span aria-hidden="true">{action.icon}</span>
              </button>
            ))}
          </div>
          {settingsButton}
        </>
      )}
    </section>
  );
}
