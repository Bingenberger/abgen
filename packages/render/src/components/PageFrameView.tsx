import type { CSSProperties } from 'react';
import type { FrameBlock, FrameRow, Mm, PageFrame } from '@abgen/model';
import { cssMm } from '../units.js';
import { fontStyle, lineWeight, resolveColor, type RenderContext } from '../context.js';
import { RichText } from '../fields/text.js';
import { RoughOverlay } from '../handDrawn/RoughOverlay.js';

/** Höhe einer Zeile des Seitenrahmens in mm. */
export const FRAME_ROW_HEIGHT: Mm = 10;

/** Breite der Punktespalte in mm. */
export const POINTS_COLUMN_WIDTH: Mm = 14;

function SelfAssessment({ style }: { style: 'smileys' | 'stars' | 'traffic' }) {
  const symbols =
    style === 'smileys' ? ['☺', '☹'] : style === 'stars' ? ['★', '★', '★'] : ['●', '●', '●'];
  const colors = style === 'traffic' ? ['#2b9e63', '#e0a500', '#c0392b'] : [];
  return (
    <span className="ab-frame-assessment">
      {symbols.map((symbol, index) => (
        <span key={index} style={colors[index] ? { color: colors[index] } : undefined}>
          {symbol}
        </span>
      ))}
    </span>
  );
}

function Block({
  block,
  context,
  pageNumber,
  pageCount,
}: {
  block: FrameBlock;
  context: RenderContext;
  pageNumber: number;
  pageCount: number;
}) {
  switch (block.kind) {
    case 'name':
    case 'date':
    case 'class':
      return (
        <span className="ab-frame-field">
          <span className="ab-frame-label">{block.label}</span>
          <span className="ab-frame-line" />
        </span>
      );
    case 'pageNumber':
      return (
        <span className="ab-frame-page">
          {block.format === 'n/m' ? `${pageNumber}/${pageCount}` : pageNumber}
        </span>
      );
    case 'title':
      return <span className="ab-frame-title">{context.document.meta.title}</span>;
    case 'text':
      return (
        <span className="ab-frame-text">
          <RichText doc={block.content} context={context} />
        </span>
      );
    case 'image': {
      const url = context.assetUrl?.(block.assetId);
      return url ? (
        <img className="ab-frame-image" src={url} alt="" />
      ) : (
        <span className="ab-frame-image ab-frame-image-missing" />
      );
    }
    case 'selfAssessment':
      return <SelfAssessment style={block.style} />;
  }
}

function Row({
  row,
  context,
  pageNumber,
  pageCount,
}: {
  row: FrameRow;
  context: RenderContext;
  pageNumber: number;
  pageCount: number;
}) {
  return (
    <div className="ab-frame-row" style={{ height: cssMm(FRAME_ROW_HEIGHT) }}>
      {row.blocks.map((block, index) => (
        <Block
          key={index}
          block={block}
          context={context}
          pageNumber={pageNumber}
          pageCount={pageCount}
        />
      ))}
    </div>
  );
}

export interface PageFrameViewProps {
  frame: PageFrame;
  context: RenderContext;
  /** Inhaltsbereich der Seite in mm. */
  content: { width: Mm; height: Mm };
}

export function frameHeaderHeight(frame: PageFrame): Mm {
  return frame.header.length * FRAME_ROW_HEIGHT;
}

export function frameFooterHeight(frame: PageFrame): Mm {
  return frame.footer.length * FRAME_ROW_HEIGHT;
}

/**
 * Seitenrahmen: Kopf- und Fußzeile aus Bausteinen, Trennlinien der
 * Aufgabenblöcke und Punktespalte (Phase 2.9). Er wird im Inhaltsbereich
 * gezeichnet, damit Felder und Rahmen dieselben Koordinaten teilen.
 */
export function PageFrameView({ frame, context, content }: PageFrameViewProps) {
  const { setup } = context.document;
  const pageNumber = context.pageIndex + 1;
  const pageCount = context.document.pages.length;
  const ink = resolveColor('#1a1a1a', setup);
  const headerHeight = frameHeaderHeight(frame);
  const footerHeight = frameFooterHeight(frame);
  const blocks = Math.max(1, frame.taskBlocks);
  const blockArea = content.height - headerHeight - footerHeight;

  const style: CSSProperties = {
    ...fontStyle(frame.font, context.document.styles.defaultFont),
    fontSize: `${frame.fontSize}pt`,
    color: ink,
  };

  return (
    <div className="ab-frame" style={style} aria-hidden="true">
      {frame.header.length > 0 ? (
        <div className="ab-frame-header">
          {frame.header.map((row, index) => (
            <Row
              key={index}
              row={row}
              context={context}
              pageNumber={pageNumber}
              pageCount={pageCount}
            />
          ))}
          <div
            className="ab-frame-rule"
            style={{ borderTopWidth: `${lineWeight(0.4, setup)}mm`, borderTopColor: ink }}
          />
        </div>
      ) : null}

      {blocks > 1
        ? Array.from({ length: blocks - 1 }, (_, index) => (
            <div
              key={index}
              className="ab-frame-block-rule"
              style={{
                top: cssMm(headerHeight + (blockArea / blocks) * (index + 1)),
                borderTopWidth: `${lineWeight(0.3, setup)}mm`,
                borderTopColor: ink,
              }}
            />
          ))
        : null}

      {frame.pointsColumn.enabled ? (
        <div
          className="ab-frame-points"
          style={{
            top: cssMm(headerHeight),
            width: cssMm(POINTS_COLUMN_WIDTH),
            height: cssMm(blockArea),
            borderLeftWidth: `${lineWeight(0.3, setup)}mm`,
            borderLeftColor: ink,
          }}
        >
          {Array.from({ length: blocks }, (_, index) => (
            <span key={index} style={{ height: cssMm(blockArea / blocks) }}>
              /
            </span>
          ))}
        </div>
      ) : null}

      {frame.footer.length > 0 || frame.pointsColumn.sumInFooter ? (
        <div
          className="ab-frame-footer"
          style={{ height: cssMm(footerHeight || FRAME_ROW_HEIGHT) }}
        >
          <div
            className="ab-frame-rule"
            style={{ borderTopWidth: `${lineWeight(0.4, setup)}mm`, borderTopColor: ink }}
          />
          {frame.footer.map((row, index) => (
            <Row
              key={index}
              row={row}
              context={context}
              pageNumber={pageNumber}
              pageCount={pageCount}
            />
          ))}
          {frame.pointsColumn.sumInFooter ? (
            <span className="ab-frame-sum">
              Punkte: <span className="ab-frame-line ab-frame-line-short" /> / ___
            </span>
          ) : null}
        </div>
      ) : null}
      <RoughOverlay enabled={setup.handDrawn} seedKey={`frame:${frame.id}:${context.pageIndex}`} />
    </div>
  );
}
