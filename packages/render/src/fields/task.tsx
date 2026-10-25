import type { CSSProperties, ReactNode } from 'react';
import type { Cell, Mm, TaskItem } from '@abgen/model';
import { cssMm } from '../units.js';
import { fontStyle, placeValueParts, resolveColor, type RenderContext } from '../context.js';
import { MATH_FIELDS } from './math.js';

/**
 * Aufgabenfelder (Phase 3.2): ein gemeinsamer Renderer, der die Zellen nach
 * ihrem `slot` anordnet. Vorgegebene Zahlen stehen immer, Lösungen nur auf dem
 * Lösungsblatt und im Editor – dort in der Lösungsfarbe (Anhang A.1/A.7).
 */

export interface CellLook {
  width: Mm;
  height: Mm;
  placeholder: 'box' | 'line' | 'none';
  /**
   * Bei Zahlenmauer und Zahlenhaus bekommt jede Zelle einen Rahmen – auch die
   * vorgegebenen Zahlen stehen dort in Kästchen. Im Rechenpäckchen werden nur
   * die Lücken eingerahmt.
   */
  frameAll: boolean;
}

export function cellLook(item: TaskItem): CellLook {
  const placeholder = item.display.placeholder;
  return {
    width: typeof item.display.cellWidth === 'number' ? item.display.cellWidth : 12,
    height: typeof item.display.cellHeight === 'number' ? item.display.cellHeight : 8,
    placeholder: placeholder === 'line' || placeholder === 'none' ? placeholder : 'box',
    frameAll: item.kind === 'numberWall' || item.kind === 'numberHouse',
  };
}

export function cellMap(cells: readonly Cell[]): Map<string, Cell> {
  return new Map(cells.map((cell) => [cell.slot, cell]));
}

export interface TaskCellProps {
  cell: Cell | undefined;
  look: CellLook;
  context: RenderContext;
  /** Zellen ohne Rahmen, z. B. Rechenzeichen. */
  plain?: boolean;
  width?: Mm;
}

/** Eine Zelle einer Aufgabe. */
export function TaskCell({ cell, look, context, plain, width }: TaskCellProps) {
  const { setup } = context.document;
  const showSolution = context.mode === 'solution' || context.mode === 'edit';
  const isSolution = cell?.role === 'solution';
  const visible = cell && (cell.role === 'given' || (isSolution && showSolution));

  const style: CSSProperties = {
    width: cssMm(width ?? look.width),
    height: cssMm(look.height),
    ...(cell?.style?.fill ? { background: resolveColor(cell.style.fill, setup) } : {}),
  };

  // Vorgegebene Zahlen stehen ohne Rahmen; Lücken bekommen Kasten oder Linie,
  // sofern die Zelle nichts anderes vorgibt (Anhang A.6).
  const border: 'box' | 'line' | undefined = plain
    ? undefined
    : cell?.style?.border === 'none'
      ? undefined
      : cell?.style?.border === 'box' || cell?.style?.border === 'line'
        ? cell.style.border
        : cell?.role === 'given' && !look.frameAll
          ? undefined
          : look.placeholder === 'none'
            ? undefined
            : look.placeholder;

  const className = [
    'ab-task-cell',
    plain ? 'ab-task-plain' : '',
    border === 'box' ? 'ab-task-box' : '',
    border === 'line' ? 'ab-task-line' : '',
    isSolution ? 'ab-task-solution' : '',
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <span
      className={className}
      style={{
        ...style,
        ...(isSolution && visible ? { color: resolveColor('solution', setup) } : {}),
      }}
      data-slot={cell?.slot}
      data-role={cell?.role}
    >
      {visible ? <TaskNumber value={cell.value ?? ''} context={context} /> : ''}
    </span>
  );
}

/** Zahl mit Stellenwertfarben, sofern die Seitenoption gesetzt ist (6.4). */
export function TaskNumber({ value, context }: { value: string | number; context: RenderContext }) {
  const parts = placeValueParts(value, context.document.setup);
  if (!parts) return <>{String(value)}</>;
  return (
    <>
      {parts.map((part, index) => (
        <span key={index} className="ab-place" style={{ color: part.color }}>
          {part.text}
        </span>
      ))}
    </>
  );
}

export interface TaskLayoutCell {
  /** Slot der Zelle; fehlt bei festen Zeichen wie „=“. */
  slot?: string;
  /** Fester Text (Rechenzeichen, Gleichheitszeichen, „Rest“). */
  text?: string;
  plain?: boolean;
  /** Abweichende Breite in mm. */
  width?: Mm;
}

export interface TaskLayout {
  /** Zeilen von oben nach unten. */
  rows: TaskLayoutCell[][];
  /** Zusätzliche Klasse für die Anordnung. */
  className: 'ab-task-rows' | 'ab-task-wall' | 'ab-task-house';
}

/** Anordnung der Zellen eines Aufgabenfeldes (Phase 3.2). */
export function taskLayout(item: TaskItem): TaskLayout {
  const look = cellLook(item);
  const slots = new Set(item.resolved.map((cell) => cell.slot));

  if (item.kind === 'operations') {
    const rows = [...new Set(item.resolved.map((cell) => cell.slot.split('.')[0]!))].sort(
      (a, b) => Number(a.slice(1)) - Number(b.slice(1)),
    );
    return {
      className: 'ab-task-rows',
      rows: rows.map((row) => [
        { slot: `${row}.first` },
        { slot: `${row}.operator`, plain: true, width: look.width / 2 },
        { slot: `${row}.second` },
        { text: '=', plain: true, width: look.width / 2 },
        { slot: `${row}.result` },
        ...(slots.has(`${row}.remainder`)
          ? [{ text: 'Rest', plain: true, width: look.width }, { slot: `${row}.remainder` }]
          : []),
      ]),
    };
  }

  if (item.kind === 'numberWall') {
    const rowCount = new Set(item.resolved.map((cell) => cell.slot.split('c')[0])).size;
    return {
      className: 'ab-task-wall',
      rows: Array.from({ length: rowCount }, (_, index) => {
        const row = rowCount - 1 - index; // oben steht die oberste Reihe
        return Array.from({ length: rowCount - row }, (_, col) => ({ slot: `r${row}c${col}` }));
      }),
    };
  }

  if (item.kind === 'numberHouse') {
    const floors = [
      ...new Set(
        item.resolved
          .filter((cell) => cell.slot.startsWith('f'))
          .map((cell) => cell.slot.split('.')[0]!),
      ),
    ].sort((a, b) => Number(a.slice(1)) - Number(b.slice(1)));
    return {
      className: 'ab-task-house',
      rows: [
        [{ slot: 'roof' }],
        ...floors.map((floor) => [{ slot: `${floor}.left` }, { slot: `${floor}.right` }]),
      ],
    };
  }

  return { className: 'ab-task-rows', rows: [] };
}

function TaskFrame({
  item,
  context,
  children,
}: {
  item: TaskItem;
  context: RenderContext;
  children: ReactNode;
}) {
  const { styles, setup } = context.document;
  return (
    <div
      className="ab-field ab-task"
      style={{
        ...fontStyle(item.font, styles.defaultFont),
        fontSize: `${item.fontSize ?? styles.defaultFontSize}pt`,
        color: resolveColor(styles.textColor, setup),
      }}
      data-kind={item.kind}
    >
      {children}
    </div>
  );
}

/** Zeichnet die Zellen eines Aufgabenfeldes nach seinem Layout. */
function TaskBody({ item, context }: { item: TaskItem; context: RenderContext }) {
  const look = cellLook(item);
  const cells = cellMap(item.resolved);
  const layout = taskLayout(item);

  return (
    <TaskFrame item={item} context={context}>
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
            {row.map((entry, index) =>
              entry.text !== undefined ? (
                <span
                  key={index}
                  className="ab-task-cell ab-task-plain"
                  style={{ width: cssMm(entry.width ?? look.width) }}
                >
                  {entry.text}
                </span>
              ) : (
                <TaskCell
                  key={index}
                  cell={cells.get(entry.slot!)}
                  look={look}
                  context={context}
                  {...(entry.plain ? { plain: true } : {})}
                  {...(entry.width !== undefined ? { width: entry.width } : {})}
                />
              ),
            )}
          </div>
        ))}
      </div>
    </TaskFrame>
  );
}

/** Aufgabenfeld zeichnen; unbekannte Arten bleiben leer (spätere Phasen). */
export function TaskContent({ item, context }: { item: TaskItem; context: RenderContext }) {
  if (item.resolved.length === 0) {
    return (
      <div className="ab-field ab-task ab-task-empty" data-kind={item.kind}>
        {context.mode === 'edit' ? <span>Aufgabe noch nicht erzeugt</span> : null}
      </div>
    );
  }
  // Felder mit eigener Darstellung (Phase 6.1).
  const special = MATH_FIELDS[item.kind];
  if (special) {
    return (
      <TaskFrame item={item} context={context}>
        {special({ item, context })}
      </TaskFrame>
    );
  }

  switch (item.kind) {
    case 'operations':
    case 'numberWall':
    case 'numberHouse':
      return <TaskBody item={item} context={context} />;
    default:
      return (
        <div className="ab-field ab-task ab-task-empty" data-kind={item.kind}>
          {context.mode === 'edit' ? <span>Diese Aufgabenart folgt später.</span> : null}
        </div>
      );
  }
}
