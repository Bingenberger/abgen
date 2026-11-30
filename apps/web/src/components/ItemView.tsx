import { memo, useRef } from 'react';
import type { PointerEvent as ReactPointerEvent } from 'react';
import type { Item } from '@abgen/model';
import { FieldContent, itemStyle, LEVEL_MARK, type RenderContext } from '@abgen/render';
import { ITEM_TYPE_LABEL } from '../state/items.js';
import { useAutoHeight } from '../hooks/useAutoHeight.js';

export interface ItemViewProps {
  item: Item;
  context: RenderContext;
  selected: boolean;
  /** Feld wird gerade im Text bearbeitet (Phase 2.1). */
  editing?: boolean;
  onPointerDown(event: ReactPointerEvent, item: Item): void;
  onDoubleClick?(item: Item): void;
}

/**
 * Ein Feld auf dem Blatt. Die Darstellung kommt aus `@abgen/render` und ist
 * damit dieselbe wie im Druck; hier liegen nur Lage, Auswahl und Bedienung.
 */
export function ItemView({
  item,
  context,
  selected,
  editing,
  onPointerDown,
  onDoubleClick,
}: ItemViewProps) {
  const element = useRef<HTMLDivElement | null>(null);
  useAutoHeight(element, item, context.mode === 'edit');

  return (
    <div
      ref={element}
      className={`item item-${item.type}${selected ? ' is-selected' : ''}${
        item.locked ? ' is-locked' : ''
      }${editing ? ' is-editing' : ''}`}
      style={itemStyle(item)}
      data-item-id={item.id}
      data-item-type={item.type}
      onPointerDown={(event) => onPointerDown(event, item)}
      onDoubleClick={() => onDoubleClick?.(item)}
      role="group"
      aria-label={`${ITEM_TYPE_LABEL[item.type]}${item.locked ? ', gesperrt' : ''}`}
    >
      <FieldContent item={item} context={context} />
      {/* Differenzierungssymbol (Phase 8.2). */}
      {item.differentiation && item.differentiation !== 'none' ? (
        <span className="ab-level-mark" aria-hidden="true">
          {LEVEL_MARK[item.differentiation]}
        </span>
      ) : null}
    </div>
  );
}

/** Felder, deren Darstellung von anderen Feldern abhängt (Lösungen, Selbstkontrolle). */
const DEPENDENT: readonly Item['type'][] = ['solutionText', 'solutionImage', 'selfCheck'];

/**
 * Darf das Feld unverändert bleiben? Beim Tippen ändert sich nur ein Feld; alle
 * anderen behalten ihre Darstellung. Bezugsgrößen, die das Feld liest, werden
 * verglichen – die Rückrufe müssen dafür stabil sein (siehe Canvas).
 */
function sameItemView(previous: ItemViewProps, next: ItemViewProps): boolean {
  if (previous.item !== next.item) return false;
  if (previous.selected !== next.selected || previous.editing !== next.editing) return false;
  const a = previous.context;
  const b = next.context;
  if (a.mode !== b.mode || a.pageIndex !== b.pageIndex) return false;
  if (a.level !== b.level || a.showLevelMarks !== b.showLevelMarks) return false;
  if (a.variantIndex !== b.variantIndex || a.personalSyllables !== b.personalSyllables) {
    return false;
  }
  // Alles außer Seiten und Metadaten kann die Darstellung beeinflussen (Seite
  // einrichten, Stile, Bilder, Silbenkorrekturen, Seed …). Unveränderte Teile
  // bleiben dank Immer dieselben Objekte.
  for (const key of Object.keys(b.document) as (keyof typeof b.document)[]) {
    if (key === 'pages' || key === 'meta') continue;
    if (a.document[key] !== b.document[key]) return false;
  }
  const id = next.item.id;
  if (a.numbers?.get(id) !== b.numbers?.get(id)) return false;
  if (a.flow?.has(id) || b.flow?.has(id)) return false;
  return !DEPENDENT.includes(next.item.type);
}

/** `ItemView`, das sich nur neu zeichnet, wenn sich an diesem Feld etwas ändert. */
export const MemoItemView = memo(ItemView, sameItemView);
