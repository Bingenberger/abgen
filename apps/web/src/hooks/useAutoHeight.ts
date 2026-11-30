import { useEffect } from 'react';
import type { Item } from '@abgen/model';
import { pxToMm } from '@abgen/render';
import { applyRects } from '../state/actions.js';

/** Unterschied, ab dem die Höhe nachgezogen wird (mm). */
const THRESHOLD_MM = 0.3;
/** Kleinste Höhe, damit ein leeres Feld greifbar bleibt. */
const MIN_HEIGHT_MM = 6;

function hasAutoHeight(item: Item): boolean {
  return (
    (item.type === 'text' || item.type === 'bubble' || item.type === 'linedText') &&
    item.autoHeight === true &&
    // Läuft der Text in ein Folgefeld weiter, bleibt die Höhe fest.
    !('flowTo' in item && item.flowTo)
  );
}

/**
 * „Höhe folgt dem Inhalt“ (Phase 2.1): misst die Höhe des gesetzten Textes und
 * passt die Feldhöhe an. Die Messung läuft in Layout-Pixeln und ist damit
 * unabhängig vom Zoom.
 */
export function useAutoHeight(
  element: React.RefObject<HTMLElement | null>,
  item: Item,
  enabled = true,
): void {
  const active = enabled && hasAutoHeight(item);

  useEffect(() => {
    if (!active || !element.current) return;
    const container = element.current;
    const padding = 'padding' in item && item.padding !== undefined ? item.padding : 1;

    const measure = () => {
      const body = container.querySelector<HTMLElement>('.ab-text-body, .ab-lined-text');
      if (!body) return;
      const needed = Math.max(MIN_HEIGHT_MM, pxToMm(body.scrollHeight) + padding * 2);
      if (Math.abs(needed - item.height) <= THRESHOLD_MM) return;
      applyRects(
        [{ id: item.id, rect: { x: item.x, y: item.y, width: item.width, height: needed } }],
        'Höhe anpassen',
        `autoheight-${item.id}`,
      );
    };

    measure();
    const observer = new ResizeObserver(measure);
    const body = container.querySelector<HTMLElement>('.ab-text-body, .ab-lined-text');
    if (body) observer.observe(body);
    return () => observer.disconnect();
  }, [active, element, item]);
}
