import { useLayoutEffect, useRef } from 'react';
import {
  clearRough,
  collectHtmlOutlines,
  drawOutlines,
  mergeOutlines,
  offsetMeasure,
  roughenSvg,
  ROUGH_GENERATED,
  ROUGH_SOURCE,
  STRAIGHT,
} from './collect.js';
import { beginRough } from './settle.js';

const PX_TO_MM = 25.4 / 96;

/** Ein Durchgang: alles Alte weg, Rahmen und Striche krumm neu zeichnen. */
function pass(root: HTMLElement, overlay: SVGSVGElement, seedKey: string): void {
  clearRough(root);
  if (root.closest('.is-editing')) return;
  const started = typeof performance !== 'undefined' ? performance.now() : 0;
  const width = root.clientWidth * PX_TO_MM;
  const height = root.clientHeight * PX_TO_MM;
  overlay.setAttribute('viewBox', `0 0 ${Math.max(width, 0.01)} ${Math.max(height, 0.01)}`);

  const { outlines, sources } = collectHtmlOutlines(root, offsetMeasure);
  const merged = mergeOutlines(outlines);
  for (const source of sources) source.setAttribute(ROUGH_SOURCE, '');
  drawOutlines(overlay, merged, seedKey, 0, merged.length);

  let index = merged.length;
  for (const svg of Array.from(root.querySelectorAll('svg'))) {
    if (svg === overlay || svg.closest(`[${STRAIGHT}],[${ROUGH_GENERATED}]`)) continue;
    index += roughenSvg(svg, seedKey, index);
  }
  if (typeof performance !== 'undefined' && typeof performance.measure === 'function') {
    try {
      performance.measure('ab-rough', { start: started, end: performance.now() });
    } catch {
      // Messung ist nur eine Hilfe.
    }
  }
}

/**
 * Ändert der Eintrag nichts an den Linien? Eigenes Erzeugtes und Lage oder
 * Auswahl des Feldkastens selbst zählen nicht (Verschieben zeichnet nicht neu);
 * nur der Wechsel in die oder aus der Bearbeitung.
 */
function ignorable(record: MutationRecord, root: Element): boolean {
  const target = record.target as Element;
  if (target.nodeType === 1 && target.closest?.(`[${ROUGH_GENERATED}]`)) return true;
  if (record.type === 'attributes') {
    if (record.attributeName?.startsWith('data-ab-rough')) return true;
    if (target !== root) return false;
    if (record.attributeName !== 'class') return true;
    const editing = (value: string | null) => /(^|\s)is-editing(\s|$)/.test(value ?? '');
    return editing(record.oldValue) === root.classList.contains('is-editing');
  }
  const nodes = [...Array.from(record.addedNodes), ...Array.from(record.removedNodes)];
  return (
    nodes.length > 0 &&
    nodes.every((node) => node.nodeType === 1 && (node as Element).hasAttribute(ROUGH_GENERATED))
  );
}

/**
 * Handgezeichneter Stil für ein Feld oder den Seitenrahmen. Steht als letztes
 * Kind im positionierten Kasten; dessen Inhalt wird nach dem Layout krumm
 * nachgezeichnet. Ausgeschaltet entsteht nichts.
 */
export function RoughOverlay({ enabled, seedKey }: { enabled: boolean; seedKey: string }) {
  const ref = useRef<SVGSVGElement | null>(null);

  useLayoutEffect(() => {
    const overlay = ref.current;
    const root = overlay?.parentElement;
    if (!enabled || !overlay || !root) return;

    let frame = 0;
    let done: (() => void) | null = null;
    const mutations =
      typeof MutationObserver === 'function'
        ? new MutationObserver((records) => {
            if (records.every((record) => ignorable(record, root))) return;
            schedule();
          })
        : null;
    // Der Beobachter meldet sich gleich beim Start: nur echte Größenänderungen zählen.
    let size = '';
    const sizeOf = () => `${root.clientWidth}x${root.clientHeight}`;
    const resize =
      typeof ResizeObserver === 'function'
        ? new ResizeObserver(() => {
            if (sizeOf() !== size) schedule();
          })
        : null;
    const observe = () =>
      mutations?.observe(root, {
        subtree: true,
        childList: true,
        characterData: true,
        attributes: true,
        attributeOldValue: true,
      });
    const run = () => {
      size = sizeOf();
      mutations?.disconnect();
      pass(root, overlay, seedKey);
      mutations?.takeRecords();
      observe();
    };
    function schedule() {
      if (frame) return;
      done ??= beginRough();
      const finish = () => {
        frame = 0;
        run();
        done?.();
        done = null;
      };
      frame =
        typeof requestAnimationFrame === 'function'
          ? requestAnimationFrame(finish)
          : (setTimeout(finish, 16) as unknown as number);
    }

    run();
    resize?.observe(root);
    // Nachgeladene Schriften verschieben Inhalte, ohne die Feldgröße zu ändern.
    const fonts = (window.document as Document & { fonts?: EventTarget }).fonts;
    const relayout = () => schedule();
    fonts?.addEventListener?.('loadingdone', relayout);
    // Fertig geladene Bilder verschieben Inhalte ebenfalls (Ereignis steigt nicht auf).
    root.addEventListener('load', relayout, true);
    return () => {
      root.removeEventListener('load', relayout, true);
      fonts?.removeEventListener?.('loadingdone', relayout);
      mutations?.disconnect();
      resize?.disconnect();
      if (frame && typeof cancelAnimationFrame === 'function') cancelAnimationFrame(frame);
      done?.();
      clearRough(root);
    };
  }, [enabled, seedKey]);

  if (!enabled) return null;
  return (
    <svg
      ref={ref}
      className="ab-rough-overlay"
      aria-hidden="true"
      data-ab-rough-gen=""
      preserveAspectRatio="none"
    />
  );
}
