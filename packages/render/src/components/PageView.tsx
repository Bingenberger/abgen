import type { CSSProperties, ReactNode } from 'react';
import {
  taskStyleOf,
  type Item,
  type Level,
  type Page,
  type WorksheetDocument,
} from '@abgen/model';
import { contentBox, sheetSize } from '../geometry.js';
import { cssMm } from '../units.js';
import {
  levelMarks,
  matchesLevel,
  flowChains,
  isVisible,
  numberingMap,
  type RenderContext,
  type RenderMode,
} from '../context.js';
import { FieldContent } from '../fields/index.js';
import { PageFrameView } from './PageFrameView.js';

export {
  PageFrameView,
  frameHeaderHeight,
  frameFooterHeight,
  FRAME_ROW_HEIGHT,
  POINTS_COLUMN_WIDTH,
  assessmentLevels,
} from './PageFrameView.js';

/** Lage, Größe und Drehung eines Feldes als CSS. */
export function itemStyle(item: Item): CSSProperties {
  return {
    position: 'absolute',
    left: cssMm(item.x),
    top: cssMm(item.y),
    width: cssMm(item.width),
    height: cssMm(item.height),
    ...(item.rotation ? { transform: `rotate(${item.rotation}deg)` } : {}),
  };
}

export interface PageViewProps {
  document: WorksheetDocument;
  pageIndex: number;
  mode?: RenderMode;
  assetUrl?: (assetId: string) => string | undefined;
  /** Zusätzlicher Inhalt im Inhaltsbereich (Editor: Auswahl und Hilfslinien). */
  overlay?: ReactNode;
  /** Felder selbst zeichnen (Editor braucht eigene Ereignisbehandlung). */
  renderItem?: (item: Item, context: RenderContext) => ReactNode;
  /** Nur Felder dieser Lerngruppe zeigen. */
  level?: Level;
  /** Lerngruppen-Zeichen neben den Feldern zeichnen (Editor). */
  showLevelMarks?: boolean;
}

/**
 * Eine Seite in realer Größe: Blatt, Ränder, Seitenrahmen und Felder.
 * Editor, Druckansicht, Lösungsblatt und später der Player nutzen dieselbe
 * Darstellung (Anhang A.1, Grundsatz 1).
 */
export function PageView({
  document: doc,
  pageIndex,
  mode = 'print',
  assetUrl,
  level,
  showLevelMarks,
  overlay,
  renderItem,
}: PageViewProps) {
  const page: Page | undefined = doc.pages[pageIndex];
  const sheet = sheetSize(doc.setup);
  const box = contentBox(doc.setup, pageIndex);
  const context: RenderContext = {
    document: doc,
    pageIndex,
    mode,
    assetUrl,
    numbers: numberingMap(doc),
    flow: flowChains(doc),
    ...(level ? { level } : {}),
    ...(showLevelMarks ? { showLevelMarks } : {}),
  };
  const frame = page?.frameId ? doc.frames[page.frameId] : undefined;

  return (
    <div
      className={`ab-sheet ab-mode-${mode}`}
      style={
        {
          width: cssMm(sheet.width),
          height: cssMm(sheet.height),
          '--ab-lw': doc.setup.lineWeight,
        } as CSSProperties
      }
      data-page={pageIndex + 1}
      data-task-style={taskStyleOf(doc.setup)}
    >
      <div
        className="ab-content"
        style={{
          position: 'absolute',
          left: cssMm(box.x),
          top: cssMm(box.y),
          width: cssMm(box.width),
          height: cssMm(box.height),
        }}
      >
        {frame ? (
          <PageFrameView
            frame={frame}
            context={context}
            content={{ width: box.width, height: box.height }}
          />
        ) : null}

        {(page?.items ?? [])
          .filter((item) => isVisible(item, mode))
          .filter((item) => matchesLevel(item, context.level))
          .map((item) =>
            renderItem ? (
              renderItem(item, context)
            ) : (
              <div
                key={item.id}
                style={itemStyle(item)}
                data-item-id={item.id}
                data-level={item.levels?.length ? item.levels.join(' ') : undefined}
              >
                <FieldContent item={item} context={context} />
                {context.showLevelMarks && item.levels?.length ? (
                  <span className="ab-level-mark" aria-hidden="true">
                    {levelMarks(item.levels)}
                  </span>
                ) : null}
              </div>
            ),
          )}

        {overlay}
      </div>
    </div>
  );
}
