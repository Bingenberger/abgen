import type { PointerEvent as ReactPointerEvent } from 'react';
import { richTextToPlain, type Item, type WorksheetDocument } from '@abgen/model';
import { cssMm } from '@abgen/render';
import { cssFontStack } from '../fonts/fontFaces.js';
import { ITEM_TYPE_LABEL } from '../state/items.js';

export interface ItemViewProps {
  item: Item;
  document: WorksheetDocument;
  selected: boolean;
  onPointerDown(event: ReactPointerEvent, item: Item): void;
}

function itemText(item: Item): string | null {
  switch (item.type) {
    case 'text':
    case 'bubble':
    case 'linedText':
      return richTextToPlain(item.content).trim() || null;
    case 'numbering':
      return item.auto ? '1.' : (item.value ?? null);
    case 'formula':
      return item.source || null;
    case 'letterCloud':
      return item.text;
    default:
      return null;
  }
}

/**
 * Darstellung eines Feldes auf dem Blatt. In Phase 1 schematisch – die
 * eigentlichen Feldtypen (Text mit Effekten, Lineaturen, Aufgaben) entstehen
 * ab Phase 2; Auswahl, Verschieben, Skalieren und Drehen arbeiten aber schon
 * mit allen Typen.
 */
export function ItemView({ item, document, selected, onPointerDown }: ItemViewProps) {
  const text = itemText(item);
  const font = 'font' in item && item.font ? item.font.family : document.styles.defaultFont.family;
  const fontSize =
    'fontSize' in item && item.fontSize ? item.fontSize : document.styles.defaultFontSize;

  return (
    <div
      className={`item item-${item.type}${selected ? ' is-selected' : ''}${item.locked ? ' is-locked' : ''}`}
      style={{
        left: cssMm(item.x),
        top: cssMm(item.y),
        width: cssMm(item.width),
        height: cssMm(item.height),
        transform: item.rotation ? `rotate(${item.rotation}deg)` : undefined,
        fontFamily: cssFontStack(font),
        fontSize: `${fontSize}pt`,
        ...shapeStyle(item),
      }}
      data-item-id={item.id}
      data-item-type={item.type}
      onPointerDown={(event) => onPointerDown(event, item)}
      role="group"
      aria-label={`${ITEM_TYPE_LABEL[item.type]}${item.locked ? ', gesperrt' : ''}`}
    >
      {text ? <span className="item-text">{text}</span> : null}
      {!text ? <span className="item-placeholder">{ITEM_TYPE_LABEL[item.type]}</span> : null}
    </div>
  );
}

function shapeStyle(item: Item): React.CSSProperties {
  if (item.type !== 'shape') return {};
  const border =
    item.stroke.weight > 0
      ? `${item.stroke.weight}mm ${item.stroke.dash === 'dashed' ? 'dashed' : item.stroke.dash === 'dotted' ? 'dotted' : 'solid'} ${item.stroke.color}`
      : 'none';
  const background = item.fill.kind === 'solid' ? item.fill.color : 'transparent';
  const radius = item.kind === 'roundRect' ? '2mm' : item.kind === 'ellipse' ? '50%' : undefined;
  return { border, background, borderRadius: radius };
}
