import { useState } from 'react';
import { useEditorStore, itemsOnPage } from '../state/editorStore.js';
import { useSelectionStore } from '../state/selectionStore.js';
import { moveLayer } from '../state/actions.js';
import { ITEM_TYPE_LABEL } from '../state/items.js';

/** Ebenenliste mit Drag & Drop; vorderstes Feld steht oben (Phase 1.4). */
export function LayerPanel() {
  const document_ = useEditorStore((state) => state.document);
  const pageIndex = useSelectionStore((state) => state.pageIndex);
  const ids = useSelectionStore((state) => state.ids);
  const select = useSelectionStore((state) => state.select);
  const [dragId, setDragId] = useState<string | null>(null);

  const items = itemsOnPage(document_, pageIndex);
  const topDown = [...items].reverse();

  return (
    <section className="layers">
      <h2>Ebenen</h2>
      {items.length === 0 ? <p className="hint">Noch keine Felder auf dieser Seite.</p> : null}
      <ul className="layer-list">
        {topDown.map((item, position) => {
          const index = items.length - 1 - position;
          return (
            <li
              key={item.id}
              draggable
              onDragStart={() => setDragId(item.id)}
              onDragOver={(event) => event.preventDefault()}
              onDrop={(event) => {
                event.preventDefault();
                if (dragId && dragId !== item.id) moveLayer(dragId, index);
                setDragId(null);
              }}
            >
              <button
                type="button"
                aria-current={ids.includes(item.id)}
                onClick={(event) =>
                  select([item.id], event.shiftKey || event.ctrlKey ? 'toggle' : 'replace')
                }
              >
                <span className="layer-type">{ITEM_TYPE_LABEL[item.type]}</span>
                <span className="layer-pos">
                  {item.x} × {item.y} mm{item.locked ? ' · gesperrt' : ''}
                  {item.groupId ? ' · Gruppe' : ''}
                </span>
              </button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
