import { useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import type { TaskItem } from '@abgen/model';
import {
  cellLook,
  cellMap,
  cssMm,
  fontStyle,
  resolveColor,
  taskLayout,
  type RenderContext,
} from '@abgen/render';
import { setTaskCell, toggleCellRole } from '../state/taskActions.js';
import { useSelectionStore } from '../state/selectionStore.js';

export interface TaskEditorProps {
  item: TaskItem;
  context: RenderContext;
}

/**
 * Zellen einer Aufgabe direkt ausfüllen (Phase 3.2): Eingabe springt zur
 * nächsten Zelle, Esc kehrt auf die Feldebene zurück. Die Anordnung kommt aus
 * demselben Layout wie die Darstellung, damit nichts verrutscht.
 */
export function TaskEditor({ item, context }: TaskEditorProps) {
  const stopEditing = useSelectionStore((state) => state.stopEditing);
  const look = cellLook(item);
  const cells = cellMap(item.resolved);
  const layout = taskLayout(item);
  const inputs = useRef<(HTMLInputElement | null)[]>([]);
  const { styles, setup } = context.document;
  if (layout.rows.length === 0) return <TaskCellDialog item={item} onClose={stopEditing} />;

  let index = -1;

  const focusNext = (current: number) => {
    const next = inputs.current[current + 1] ?? inputs.current[0];
    next?.focus();
    next?.select();
  };

  return (
    <div
      className="ab-field ab-task task-editing"
      style={{
        ...fontStyle(item.font, styles.defaultFont),
        fontSize: `${item.fontSize ?? styles.defaultFontSize}pt`,
        color: resolveColor(styles.textColor, setup),
      }}
      onPointerDown={(event) => event.stopPropagation()}
    >
      <div className={layout.className}>
        {layout.rows.map((row, rowIndex) => (
          <div
            className={
              rowIndex === 0 && layout.className === 'ab-task-house'
                ? 'ab-task-row ab-task-roof'
                : 'ab-task-row'
            }
            key={rowIndex}
            style={{ height: cssMm(look.height) }}
          >
            {row.map((entry, cellIndex) => {
              if (entry.text !== undefined) {
                return (
                  <span
                    key={cellIndex}
                    className="ab-task-cell ab-task-plain"
                    style={{ width: cssMm(entry.width ?? look.width) }}
                  >
                    {entry.text}
                  </span>
                );
              }
              const cell = cells.get(entry.slot!);
              if (entry.plain) {
                return (
                  <span
                    key={cellIndex}
                    className="ab-task-cell ab-task-plain"
                    style={{ width: cssMm(entry.width ?? look.width) }}
                  >
                    {String(cell?.value ?? '')}
                  </span>
                );
              }

              index += 1;
              const position = index;
              return (
                <input
                  key={cellIndex}
                  ref={(element) => {
                    inputs.current[position] = element;
                  }}
                  className={`ab-task-cell ab-task-input${cell?.role === 'solution' ? ' is-solution' : ''}`}
                  style={{ width: cssMm(entry.width ?? look.width), height: cssMm(look.height) }}
                  value={String(cell?.value ?? '')}
                  aria-label={`Zelle ${entry.slot}`}
                  data-slot={entry.slot}
                  data-role={cell?.role}
                  autoFocus={position === 0}
                  onChange={(event) => setTaskCell(item.id, entry.slot!, event.target.value)}
                  onKeyDown={(event) => {
                    if (event.key === 'Enter') {
                      event.preventDefault();
                      focusNext(position);
                    }
                    if (event.key === 'Escape') {
                      event.preventDefault();
                      stopEditing();
                    }
                    // Mit Alt wird die Zelle zur Lücke oder wieder zur Vorgabe.
                    if (event.key === 'l' && event.altKey) {
                      event.preventDefault();
                      toggleCellRole(item.id, entry.slot!);
                    }
                  }}
                />
              );
            })}
          </div>
        ))}
      </div>
    </div>
  );
}

function TaskCellDialog({ item, onClose }: { item: TaskItem; onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    dialog.current?.showModal();
  }, []);
  return createPortal(
    <dialog
      ref={dialog}
      className="help-dialog"
      aria-label="Aufgabenzellen bearbeiten"
      onClose={onClose}
    >
      <header>
        <h2>Aufgabenzellen bearbeiten</h2>
        <button type="button" aria-label="Schließen" onClick={onClose}>
          ×
        </button>
      </header>
      <p>
        Vorgaben und Lösungen bearbeiten. Die Lösungen dieser Aufgabenart werden bei eigenen
        Änderungen nicht automatisch neu berechnet.
      </p>
      <div className="task-cell-list">
        {item.resolved.map((cell, index) => (
          <label className="field" key={cell.slot}>
            <span>
              Zelle {index + 1} · {cell.role === 'solution' ? 'Lösung' : 'Vorgabe'}
            </span>
            <input
              aria-label={`Zelle ${index + 1}`}
              value={String(cell.value ?? '')}
              onChange={(event) => setTaskCell(item.id, cell.slot, event.target.value)}
            />
            <button type="button" onClick={() => toggleCellRole(item.id, cell.slot)}>
              Als {cell.role === 'solution' ? 'Vorgabe' : 'Lücke'}
            </button>
          </label>
        ))}
      </div>
      <footer>
        <button type="button" onClick={onClose}>
          Fertig
        </button>
      </footer>
    </dialog>,
    document.body,
  );
}
