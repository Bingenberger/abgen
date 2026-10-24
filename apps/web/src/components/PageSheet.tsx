import type { ReactNode } from 'react';
import type { PageSetup } from '@abgen/model';
import { contentBox, cssMm, sheetSize } from '@abgen/render';

export interface PageSheetProps {
  setup: PageSetup;
  pageIndex: number;
  /** Seitenzahl zur Anzeige. */
  label: string;
  children?: ReactNode;
}

/**
 * Ein Blatt in realer Größe: Maße in mm, Ränder sichtbar. Felder werden ab
 * Phase 1.1 in den Inhaltsbereich gezeichnet.
 */
export function PageSheet({ setup, pageIndex, label, children }: PageSheetProps) {
  const sheet = sheetSize(setup);
  const box = contentBox(setup, pageIndex);
  return (
    <figure className="sheet-wrapper">
      <div
        className="sheet"
        style={{ width: cssMm(sheet.width), height: cssMm(sheet.height) }}
        data-testid={`seite-${pageIndex + 1}`}
      >
        <div
          className="sheet-content"
          style={{
            left: cssMm(box.x),
            top: cssMm(box.y),
            width: cssMm(box.width),
            height: cssMm(box.height),
          }}
        >
          {children}
        </div>
      </div>
      <figcaption>{label}</figcaption>
    </figure>
  );
}
