import type { CSSProperties } from 'react';
import type {
  DragEvent as ReactDragEvent,
  PointerEvent as ReactPointerEvent,
  ReactNode,
} from 'react';
import { taskStyleOf, type PageSetup } from '@abgen/model';
import { contentBox, cssMm, sheetSize } from '@abgen/render';

export interface PageSheetProps {
  setup: PageSetup;
  pageIndex: number;
  label: string;
  /** Raster im Inhaltsbereich zeigen (Benutzereinstellung). */
  grid?: { visible: boolean; step: number };
  active?: boolean;
  onPointerDown?(event: ReactPointerEvent): void;
  onDragOver?(event: ReactDragEvent<HTMLDivElement>): void;
  onDrop?(event: ReactDragEvent<HTMLDivElement>): void;
  children?: ReactNode;
}

/**
 * Ein Blatt in realer Größe: Maße in mm, Ränder sichtbar. Felder liegen im
 * Inhaltsbereich und werden relativ zu dessen linker oberer Ecke platziert.
 */
export function PageSheet({
  setup,
  pageIndex,
  label,
  grid,
  active = true,
  onPointerDown,
  onDragOver,
  onDrop,
  children,
}: PageSheetProps) {
  const sheet = sheetSize(setup);
  const box = contentBox(setup, pageIndex);
  const gridStyle =
    grid?.visible && grid.step > 0
      ? {
          backgroundImage:
            'linear-gradient(to right, var(--grid-line) 0 1px, transparent 1px 100%), linear-gradient(to bottom, var(--grid-line) 0 1px, transparent 1px 100%)',
          backgroundSize: `${grid.step}mm ${grid.step}mm`,
        }
      : undefined;

  return (
    <figure className="sheet-wrapper">
      <div
        className={`sheet${active ? ' is-active' : ''}`}
        style={
          {
            width: cssMm(sheet.width),
            height: cssMm(sheet.height),
            '--ab-lw': setup.lineWeight,
          } as CSSProperties
        }
        data-task-style={taskStyleOf(setup)}
        data-testid={`seite-${pageIndex + 1}`}
        data-sheet={pageIndex}
      >
        <div
          className="sheet-content"
          style={{
            left: cssMm(box.x),
            top: cssMm(box.y),
            width: cssMm(box.width),
            height: cssMm(box.height),
            ...gridStyle,
          }}
          onPointerDown={onPointerDown}
          onDragOver={onDragOver}
          onDrop={onDrop}
        >
          {children}
        </div>
      </div>
      <figcaption>{label}</figcaption>
    </figure>
  );
}
