import { useRef } from 'react';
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
